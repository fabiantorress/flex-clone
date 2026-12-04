import type {
  SessionPerson,
  SessionResponse,
  TokensResponse,
  UpdateSkillsResponse,
} from "@flex-clone/shared";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { BffError, type BffClient } from "../bff/client";
import { useActions } from "../core/extensions";
import { createChatClient, type ChatClient } from "../chat/conversationsClient";
import { createPhone, type Phone, type PhoneSnapshot } from "../voice/phone";
import {
  connectWorker,
  type ActivityInfo,
  type WorkerConnection,
  type WorkerSnapshot,
} from "./workerConnection";

export interface Session {
  person: SessionPerson;
  identity: string;
  /** null hasta que el SDK de TaskRouter conecta. */
  worker: WorkerSnapshot | null;
  activities: ActivityInfo[];
  bff: BffClient;
  /** Conexión con TaskRouter (reservas, actividad). */
  connection: WorkerConnection;
  /** Teléfono del navegador y el estado de sus llamadas. */
  phone: Phone;
  phoneState: PhoneSnapshot;
  /** Cliente de Conversations para los chats. */
  chat: ChatClient;
}

type State =
  | { status: "starting" }
  | { status: "error"; message: string }
  | { status: "ready"; session: Session };

const SessionContext = createContext<Session | null>(null);

/** Margen para renovar los tokens antes de que expiren. */
const REFRESH_AT = 0.8;

/**
 * Abre la sesión del agente: sincroniza el worker en el BFF, conecta el SDK de
 * TaskRouter y el teléfono del navegador, renueva los tokens y registra las
 * acciones base del bus.
 */
export function SessionProvider({
  bff,
  onLoggedOut,
  connect = connectWorker,
  makePhone = createPhone,
  makeChat = createChatClient,
  children,
}: {
  bff: BffClient;
  onLoggedOut: () => void;
  connect?: (token: string) => WorkerConnection;
  makePhone?: (token: string) => Phone;
  makeChat?: (token: string) => ChatClient;
  children: ReactNode;
}) {
  const actions = useActions();
  const [state, setState] = useState<State>({ status: "starting" });

  useEffect(() => {
    let cancelled = false;
    let connection: WorkerConnection | undefined;
    let phone: Phone | undefined;
    let chat: ChatClient | undefined;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    const cleanups: (() => void)[] = [];

    const scheduleRefresh = (ttlSeconds: number) => {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(refreshTokens, ttlSeconds * 1000 * REFRESH_AT);
    };

    async function refreshTokens() {
      try {
        const tokens = await bff.post<TokensResponse>("/api/tokens");
        if (cancelled) return;
        connection?.updateToken(tokens.taskRouter);
        phone?.updateToken(tokens.voice);
        await chat?.updateToken(tokens.conversations);
        scheduleRefresh(tokens.ttlSeconds);
      } catch (error) {
        console.error("No se pudieron renovar los tokens", error);
        if (!cancelled) refreshTimer = setTimeout(refreshTokens, 30_000);
      }
    }

    async function start() {
      let response: SessionResponse;
      try {
        response = await bff.post<SessionResponse>("/api/session");
      } catch (error) {
        // Sin sesión, el cliente ya está redirigiendo al login.
        if (error instanceof BffError && error.status === 401) return;
        if (!cancelled) setState({ status: "error", message: (error as Error).message });
        return;
      }
      if (cancelled) return;

      const conn = connect(response.tokens.taskRouter);
      const tel = makePhone(response.tokens.voice);
      const chatClient = makeChat(response.tokens.conversations);
      connection = conn;
      phone = tel;
      chat = chatClient;

      let current: Session = {
        person: response.person,
        identity: response.worker.identity,
        bff,
        connection: conn,
        phone: tel,
        phoneState: tel.snapshot(),
        chat: chatClient,
        worker: null,
        activities: [],
      };
      const update = (patch: Partial<Session>) => {
        current = { ...current, ...patch };
        setState({ status: "ready", session: current });
      };
      update({});

      cleanups.push(
        conn.on("change", (worker) => update({ worker, activities: conn.activities() })),
        conn.on("tokenExpired", () => void refreshTokens()),
        conn.on("error", (error) => console.error("TaskRouter", error)),
        tel.subscribe((phoneState) => update({ phoneState })),
      );
      scheduleRefresh(response.tokens.ttlSeconds);

      cleanups.push(
        actions.register("SetActivity", ({ activitySid }) => conn.setActivity(activitySid)),
        actions.register("UpdateSkills", async ({ skills }) => {
          await bff.put<UpdateSkillsResponse>("/api/me/skills", { skills });
        }),
        actions.register("Logout", async () => {
          const snapshot = conn.snapshot();
          const message = logoutWarning(snapshot?.openTaskCount ?? 0, snapshot?.offeredTaskCount ?? 0);
          if (message && !window.confirm(message)) return;
          await bff.post("/api/session/end");
          conn.disconnect();
          tel.destroy();
          chatClient.shutdown();
          onLoggedOut();
        }),
      );
    }

    void start();

    return () => {
      cancelled = true;
      clearTimeout(refreshTimer);
      for (const cleanup of cleanups) cleanup();
      connection?.disconnect();
      phone?.destroy();
      chat?.shutdown();
    };
  }, [bff, actions, connect, makePhone, makeChat, onLoggedOut]);

  if (state.status === "starting") return <FullScreenMessage>Iniciando sesión…</FullScreenMessage>;
  if (state.status === "error") {
    return (
      <FullScreenMessage>
        <p className="font-medium">No se pudo iniciar la sesión.</p>
        <p className="mt-1 text-sm text-muted-foreground">{state.message}</p>
      </FullScreenMessage>
    );
  }
  return <SessionContext.Provider value={state.session}>{children}</SessionContext.Provider>;
}

/** Aviso antes de cerrar sesión si hay tareas abiertas u ofrecidas. */
export function logoutWarning(open: number, offered: number): string | null {
  const parts = [
    open > 0 ? (open === 1 ? "1 tarea abierta" : `${open} tareas abiertas`) : null,
    offered > 0 ? (offered === 1 ? "1 tarea ofrecida" : `${offered} tareas ofrecidas`) : null,
  ].filter(Boolean);
  if (parts.length === 0) return null;
  const rejected = offered > 0 ? " Las ofrecidas se rechazan y vuelven a la cola." : "";
  return `Tienes ${parts.join(" y ")}.${rejected} ¿Cerrar sesión de todos modos?`;
}

export function useSession(): Session {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession fuera de SessionProvider");
  return value;
}

export function FullScreenMessage({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center p-6 text-center">{children}</div>
  );
}
