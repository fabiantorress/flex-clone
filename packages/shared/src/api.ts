import type { SkillGroup } from "./skills";
import type { WorkerAttributes } from "./worker";

/**
 * Contrato HTTP entre la app web y el BFF. Las rutas `/api/*` exigen la cookie
 * de sesión y el header `X-Requested-With: flex-clone` (ADR 0012).
 */
export const API_CSRF_HEADER = "x-requested-with";
export const API_CSRF_VALUE = "flex-clone";

export interface SessionPerson {
  name: string;
  email: string;
  roles: string[];
  company: string | null;
  team: string[];
}

/** `POST /api/session`: sincroniza el worker y entrega los tokens del navegador. */
export interface SessionResponse {
  person: SessionPerson;
  worker: {
    sid: string;
    identity: string;
    attributes: WorkerAttributes;
    created: boolean;
  };
  tokens: TokensResponse;
}

/** `POST /api/tokens`: renueva los tokens antes de que expiren. */
export interface TokensResponse {
  taskRouter: string;
  /** Token del teléfono del navegador (Voice SDK); recibe las llamadas de las tareas de voz. */
  voice: string;
  /** Token de Conversations: el agente lee y escribe en sus chats. */
  conversations: string;
  ttlSeconds: number;
}

/** `POST /api/session/end`: pasa al agente a Offline. */
export interface EndSessionResponse {
  ok: true;
}

/** `GET /api/skills`: grupos de skills que la persona puede activarse. */
export interface SkillsResponse {
  groups: SkillGroup[];
}

/** `PUT /api/me/skills` */
export interface UpdateSkillsRequest {
  skills: string[];
}
export interface UpdateSkillsResponse {
  skills: string[];
}

/** `POST /api/heartbeat`. El BFF acota cada campo; la identidad sale de la sesión. */
export interface HeartbeatRequest {
  level?: "good" | "degraded" | "bad";
  inCall?: boolean;
  taskSid?: string | null;
  mos?: number | null;
  warnings?: string[];
  network?: unknown;
  visibility?: "visible" | "hidden";
  beatIntervalMs?: number;
  appVersion?: string;
}

/**
 * `POST /api/tasks/:taskSid/conference`: el navegador avisa que su llamada entró
 * a la conferencia de la tarea; el BFF anota en la tarea `conference.sid` y
 * `conference.participants.{worker, customer}`, igual que Flex (ADR 0005).
 */
export interface ConferenceSyncRequest {
  workerCallSid: string;
}
export interface ConferenceSyncResponse {
  conferenceSid: string;
  participants: { worker: string; customer: string | null };
}

/**
 * `POST /api/tasks/:taskSid/join`: después de aceptar un chat, el BFF agrega al
 * agente a la conversación como participante con su identity (como Flex).
 */
export interface JoinChatResponse {
  conversationSid: string;
  /** false si ya era participante. */
  joined: boolean;
}

/**
 * `POST /api/tasks/:taskSid/end-chat`: terminar el chat. Primero pasa la tarea a
 * cierre y después cierra la conversación (si lo segundo falla, la conversación
 * queda abierta, que es recuperable; una tarea huérfana no).
 */
export interface EndChatResponse {
  conversationClosed: boolean;
}

/** `POST /api/tasks/:taskSid/hold`: poner o sacar al cliente de espera. */
export interface HoldRequest {
  hold: boolean;
}
export interface HoldResponse {
  hold: boolean;
}

/** `POST /api/tasks/:taskSid/interactions`: últimas interacciones del cliente (Overview). */
export interface InteractionsResponse {
  /** false si la tarea no tiene cliente: no se muestra la tarjeta. */
  hasClient: boolean;
  interactions: { interaction: Record<string, unknown>; foundBy: string }[];
}

export interface ApiErrorBody {
  error: string;
  message: string;
  details?: unknown;
}
