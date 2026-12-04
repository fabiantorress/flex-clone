import type { Conversation, Message, Participant } from "@twilio/conversations";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatClient } from "./conversationsClient";

export interface ChatMessage {
  sid: string;
  index: number;
  author: string | null;
  body: string | null;
  date: Date | null;
  media: { sid: string; filename: string | null; contentType: string; url: () => Promise<string | null> }[];
}

export interface ChatState {
  status: "loading" | "ready" | "error";
  error: string | null;
  messages: ChatMessage[];
  /** Quiénes están escribiendo (identity o dirección). */
  typing: string[];
  closed: boolean;
  /** Último mensaje que el agente ya había leído al abrir el chat (para la línea "Nuevo"). */
  lastReadIndex: number | null;
}

const PAGE_SIZE = 100;

function toChatMessage(m: Message): ChatMessage {
  return {
    sid: m.sid,
    index: m.index,
    author: m.author,
    body: m.body,
    date: m.dateCreated,
    media: (m.attachedMedia ?? []).map((media) => ({
      sid: media.sid,
      filename: media.filename,
      contentType: media.contentType,
      url: () => media.getContentTemporaryUrl(),
    })),
  };
}

function participantName(p: Participant): string {
  return p.identity ?? p.sid;
}

/**
 * Estado en vivo de una conversación: mensajes, quién escribe y si está cerrada.
 * Marca como leído lo que llega mientras la vista está abierta.
 */
export function useChat(chat: ChatClient, conversationSid: string | undefined) {
  const [state, setState] = useState<ChatState>({
    status: "loading",
    error: null,
    messages: [],
    typing: [],
    closed: false,
    lastReadIndex: null,
  });
  const conversationRef = useRef<Conversation | null>(null);

  useEffect(() => {
    if (!conversationSid) return;
    let cancelled = false;
    let conversation: Conversation | null = null;
    const typing = new Set<string>();

    const onMessageAdded = (m: Message) => {
      setState((s) =>
        s.messages.some((x) => x.sid === m.sid) ? s : { ...s, messages: [...s.messages, toChatMessage(m)] },
      );
      void conversation?.setAllMessagesRead().catch(() => {});
    };
    const onMessageUpdated = ({ message }: { message: Message }) =>
      setState((s) => ({
        ...s,
        messages: s.messages.map((x) => (x.sid === message.sid ? toChatMessage(message) : x)),
      }));
    const onMessageRemoved = (m: Message) =>
      setState((s) => ({ ...s, messages: s.messages.filter((x) => x.sid !== m.sid) }));
    const onTypingStarted = (p: Participant) => {
      typing.add(participantName(p));
      setState((s) => ({ ...s, typing: [...typing] }));
    };
    const onTypingEnded = (p: Participant) => {
      typing.delete(participantName(p));
      setState((s) => ({ ...s, typing: [...typing] }));
    };
    const onUpdated = () => setState((s) => ({ ...s, closed: conversation?.state?.current === "closed" }));

    (async () => {
      try {
        conversation = await chat.getConversation(conversationSid);
        if (cancelled) return;
        conversationRef.current = conversation;
        const page = await conversation.getMessages(PAGE_SIZE);
        if (cancelled) return;
        setState({
          status: "ready",
          error: null,
          messages: page.items.map(toChatMessage),
          typing: [],
          closed: conversation.state?.current === "closed",
          lastReadIndex: conversation.lastReadMessageIndex ?? null,
        });
        conversation.on("messageAdded", onMessageAdded);
        conversation.on("messageUpdated", onMessageUpdated);
        conversation.on("messageRemoved", onMessageRemoved);
        conversation.on("typingStarted", onTypingStarted);
        conversation.on("typingEnded", onTypingEnded);
        conversation.on("updated", onUpdated);
        void conversation.setAllMessagesRead().catch(() => {});
      } catch (error) {
        if (!cancelled) {
          setState((s) => ({ ...s, status: "error", error: (error as Error).message || "No se pudo abrir el chat" }));
        }
      }
    })();

    return () => {
      cancelled = true;
      conversation?.removeListener("messageAdded", onMessageAdded);
      conversation?.removeListener("messageUpdated", onMessageUpdated);
      conversation?.removeListener("messageRemoved", onMessageRemoved);
      conversation?.removeListener("typingStarted", onTypingStarted);
      conversation?.removeListener("typingEnded", onTypingEnded);
      conversation?.removeListener("updated", onUpdated);
      conversationRef.current = null;
    };
  }, [chat, conversationSid]);

  const send = useCallback(async (text: string) => {
    const conversation = conversationRef.current;
    if (!conversation) throw new Error("El chat todavía no está listo.");
    await conversation.sendMessage(text);
  }, []);

  const sendFile = useCallback(async (file: File) => {
    const conversation = conversationRef.current;
    if (!conversation) throw new Error("El chat todavía no está listo.");
    await conversation.sendMessage({ contentType: file.type || "application/octet-stream", filename: file.name, media: file });
  }, []);

  const notifyTyping = useCallback(() => {
    void conversationRef.current?.typing().catch(() => {});
  }, []);

  return { state, send, sendFile, notifyTyping };
}
