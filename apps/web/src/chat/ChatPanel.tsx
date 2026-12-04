import { conversationSidOf, isBotAuthor, SLOTS } from "@flex-clone/shared";
import { FileText, Loader2, Paperclip, UserRound } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Button } from "../components/ui/button";
import { Slot } from "../core/extensions";
import { cn } from "../lib/utils";
import { useSession } from "../session/SessionProvider";
import type { TaskView } from "../session/workerConnection";
import { useChat, type ChatMessage } from "./useChat";

type Who = "me" | "bot" | "customer" | "other";

/** Para mostrar, se decodifica la identity (`juan_40acuba_2Ecom` → `juan@acuba.com`). */
export function decodeIdentity(identity: string): string {
  try {
    return decodeURIComponent(identity.replace(/_([0-9A-F]{2})/g, "%$1"));
  } catch {
    return identity;
  }
}

/**
 * Nombre del cliente para mostrar. En el webchat, `customerName` suele ser la
 * identity anónima del visitante (`FX…`): en ese caso se muestra "Cliente".
 */
export function displayCustomerName(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) return "Cliente";
  const name = value.trim();
  return /^[A-Za-z]{2}[0-9a-f]{32}$/.test(name) ? "Cliente" : name;
}

/** Identity de un agente: el email codificado al estilo Flex (`..._40..._2Ecom`). */
const AGENT_IDENTITY = /_40[^\s]*_2E/;

export function whoIs(author: string | null, myIdentity: string, customerIdentities: string[]): Who {
  if (!author) return "other";
  if (author === myIdentity) return "me";
  if (isBotAuthor(author)) return "bot";
  if (customerIdentities.includes(author) || /^(whatsapp|messenger|telegram|sms):|^\+/.test(author)) {
    return "customer";
  }
  // Otro agente (transferencia, supervisor) o un remitente con nombre (bienvenida automática).
  if (AGENT_IDENTITY.test(author) || /\s/.test(author)) return "other";
  // Lo demás es la identity anónima del visitante del webchat (FX…, etc.).
  return "customer";
}

/**
 * Chat de la tarea, como el de Flex: burbujas con autor y hora, la línea "Nuevo"
 * antes de lo no leído, y abajo la caja de mensaje con adjuntar y enviar.
 */
export function ChatPanel({ task }: { task: TaskView }) {
  const { chat, identity } = useSession();
  const conversationSid = conversationSidOf(task.attributes);
  const { state, send, sendFile, notifyTyping } = useChat(chat, conversationSid);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const customerName = displayCustomerName(task.attributes.customerName);
  const customerIdentities = [task.attributes.from, task.attributes.customerAddress].filter(
    (v): v is string => typeof v === "string",
  );
  const canWrite = state.status === "ready" && !state.closed && task.status === "accepted";

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [state.messages.length]);

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    const body = text.trim();
    if (!body || !canWrite) return;
    setSending(true);
    setError(null);
    try {
      await send(body);
      setText("");
    } catch (e) {
      setError((e as Error).message || "No se pudo enviar el mensaje.");
    } finally {
      setSending(false);
    }
  }

  async function attach(file: File | undefined) {
    if (!file || !canWrite) return;
    setSending(true);
    setError(null);
    try {
      await sendFile(file);
    } catch (e) {
      setError((e as Error).message || "No se pudo enviar el archivo.");
    } finally {
      setSending(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submit();
    }
  }

  if (!conversationSid) {
    return <p className="p-4 text-sm text-muted-foreground">Esta tarea no tiene una conversación asociada.</p>;
  }

  const firstUnread =
    state.lastReadIndex === null ? null : state.messages.find((m) => m.index > state.lastReadIndex!)?.sid;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-auto px-4 py-4" aria-live="polite">
        {state.status === "loading" && (
          <div className="flex justify-center py-8">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        )}
        {state.status === "error" && <p className="text-sm text-destructive">{state.error}</p>}
        {state.messages.map((message) => (
          <Fragment key={message.sid}>
            {message.sid === firstUnread && (
              <div className="flex items-center gap-3 text-xs text-destructive" role="separator">
                <span className="h-px flex-1 bg-destructive" />
                Nuevo
                <span className="h-px flex-1 bg-destructive" />
              </div>
            )}
            <Bubble
              message={message}
              who={whoIs(message.author, identity, customerIdentities)}
              customerName={customerName}
              task={task}
            />
          </Fragment>
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="h-5 shrink-0 px-4 text-xs text-muted-foreground">
        {state.typing.length > 0 && `${customerName} está escribiendo…`}
      </div>

      {state.closed || task.status !== "accepted" ? (
        <p className="shrink-0 border-t border-border px-4 py-3 text-sm text-muted-foreground">
          {state.closed ? "La conversación está cerrada." : "El chat terminó; la tarea está en cierre."}
        </p>
      ) : (
        <form onSubmit={submit} className="shrink-0 space-y-2 px-4 pb-4">
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              notifyTyping();
            }}
            onKeyDown={onKeyDown}
            rows={1}
            placeholder="Escribe un mensaje"
            aria-label="Mensaje"
            disabled={!canWrite}
            className="block max-h-40 min-h-11 w-full resize-y rounded-md border border-input bg-background px-4 py-2.5 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          />
          <div className="flex items-center gap-1">
            <input ref={fileRef} type="file" className="hidden" onChange={(e) => void attach(e.target.files?.[0])} />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Adjuntar archivo"
              disabled={!canWrite || sending}
              onClick={() => fileRef.current?.click()}
            >
              <Paperclip />
            </Button>
            <Slot name={SLOTS.MessageInputActions} props={{ task, setText }} />
            <div className="flex-1" />
            <Button type="submit" disabled={!canWrite || sending || !text.trim()}>
              {sending ? <Loader2 className="animate-spin" /> : "Enviar"}
            </Button>
          </div>
        </form>
      )}
      {error && <p className="shrink-0 px-4 pb-2 text-sm text-destructive">{error}</p>}
    </div>
  );
}

const WHO_LABEL: Record<Who, string | null> = { me: null, bot: null, customer: null, other: null };

function Bubble({
  message,
  who,
  customerName,
  task,
}: {
  message: ChatMessage;
  who: Who;
  customerName: string;
  task: TaskView;
}) {
  const label =
    WHO_LABEL[who] ??
    (who === "customer"
      ? customerName
      : who === "me"
        ? "Tú"
        : decodeIdentity(message.author ?? "Desconocido"));
  return (
    <div className="flex items-end gap-3">
      <UserRound className="mb-1 size-5 shrink-0 text-muted-foreground" aria-hidden />
      <div
        className={cn(
          "min-w-0 max-w-[85%] rounded-lg bg-card px-4 py-3 text-sm text-card-foreground",
          who === "me" && "ring-1 ring-link/40",
        )}
      >
        <p className="mb-1 flex items-baseline justify-between gap-6 text-xs">
          <span className="truncate font-bold">{label}</span>
          {message.date && (
            <span className="shrink-0 tabular-nums">
              {message.date.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
        </p>
        {message.body && <p className="whitespace-pre-wrap break-words leading-relaxed">{message.body}</p>}
        {message.media.map((media) => (
          <MediaItem key={media.sid} media={media} />
        ))}
        <Slot name={SLOTS.MessageBubble} props={{ message, task }} />
      </div>
    </div>
  );
}

function MediaItem({ media }: { media: ChatMessage["media"][number] }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void media
      .url()
      .then((u) => !cancelled && setUrl(u))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [media]);

  if (media.contentType.startsWith("image/") && url) {
    return (
      <a href={url} target="_blank" rel="noreferrer">
        <img src={url} alt={media.filename ?? "Imagen"} className="mt-2 max-h-60 rounded" />
      </a>
    );
  }
  return (
    <a href={url ?? undefined} target="_blank" rel="noreferrer" className="mt-2 flex items-center gap-2 underline">
      <FileText className="size-4" />
      {media.filename ?? "Archivo"}
    </a>
  );
}
