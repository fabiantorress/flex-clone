import type { AccountSkillCatalog, WorkerAttributes } from "@flex-clone/shared";
import type { Auth0User } from "./auth/profile";
import type { InteractionQuery, InteractionRecord } from "./callcentre/interactions";

/**
 * Puertos hacia afuera. Las implementaciones reales están en `twilio/` y
 * `skills/catalog.ts`; los tests usan dobles en memoria.
 */

export interface WorkerRecord {
  sid: string;
  friendlyName: string;
  attributes: WorkerAttributes;
}

export interface ActivityRecord {
  sid: string;
  name: string;
  available: boolean;
}

export interface TaskRecord {
  sid: string;
  channel: string;
  assignmentStatus: string;
  attributes: Record<string, unknown>;
}

export interface TaskRouterGateway {
  findWorkersByEmail(email: string): Promise<WorkerRecord[]>;
  getWorker(sid: string): Promise<WorkerRecord>;
  createWorker(friendlyName: string, attributes: WorkerAttributes): Promise<WorkerRecord>;
  updateWorkerAttributes(sid: string, attributes: WorkerAttributes): Promise<WorkerRecord>;
  listActivities(): Promise<ActivityRecord[]>;
  setWorkerActivity(sid: string, activitySid: string): Promise<void>;
  getTask(taskSid: string): Promise<TaskRecord>;
  /** Pasa la tarea a cierre (`wrapping`) por REST. */
  wrapTask(taskSid: string, reason: string): Promise<void>;
  updateTaskAttributes(taskSid: string, attributes: Record<string, unknown>): Promise<void>;
  /** Estados de las reservas de esa tarea para ese worker. */
  reservationStatuses(taskSid: string, workerSid: string): Promise<string[]>;
}

export interface ParticipantRecord {
  callSid: string;
  label: string | null;
  hold: boolean;
}

/** Conferencias de voz. TaskRouter nombra la conferencia de una tarea con su SID. */
export interface ConferenceGateway {
  findActive(friendlyName: string): Promise<{ sid: string } | null>;
  participants(conferenceSid: string): Promise<ParticipantRecord[]>;
  setHold(conferenceSid: string, callSid: string, hold: boolean): Promise<void>;
}

/** Conversaciones de los chats (servicio CONVERSATION_SERVICE_SID). */
export interface ConversationsGateway {
  /** Agrega a la persona como participante si todavía no lo es. Devuelve si la agregó. */
  ensureParticipant(conversationSid: string, identity: string): Promise<boolean>;
  close(conversationSid: string): Promise<void>;
}

export interface TokenIssuer {
  taskRouterToken(worker: { sid: string; identity: string }): string;
  /** Teléfono del navegador: recibe las llamadas de las tareas de voz en `client:<identity>`. */
  voiceToken(worker: { sid: string; identity: string }): string;
  /** Chats: el agente lee y escribe como participante con su identity, igual que en Flex. */
  conversationsToken(worker: { sid: string; identity: string }): string;
  readonly ttlSeconds: number;
}

/** Sync map `flex_agent_connection`, la misma que lee hoy Teams en Flex. */
export interface ConnectionMap {
  upsert(key: string, data: Record<string, unknown>): Promise<void>;
}

/** Historial de interacciones del cliente (Lambda de callcentrever2). */
export interface InteractionHistory {
  pull(query: InteractionQuery): Promise<InteractionRecord[]>;
}

export interface SkillCatalogSource {
  get(): Promise<AccountSkillCatalog>;
}

export interface LoginRequest {
  /** URL de Auth0 a la que se redirige el navegador. */
  url: string;
  state: string;
  nonce: string;
  verifier: string;
}

/** Login con Auth0 (Regular Web Application, ADR 0012). */
export interface IdentityProvider {
  newLoginRequest(redirectUri: string): LoginRequest;
  completeLogin(input: {
    code: string;
    verifier: string;
    nonce: string;
    redirectUri: string;
  }): Promise<{ sub: string }>;
  logoutUrl(returnTo: string): string;
}

/** Usuarios de Auth0 (Management API con la M2M del serverless `auth0`). */
export interface UserDirectory {
  getUser(sub: string): Promise<Auth0User>;
}
