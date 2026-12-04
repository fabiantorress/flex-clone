import { conversationSidOf } from "@flex-clone/shared";
import type { TaskView } from "../session/workerConnection";

/**
 * Cómo se acepta una tarea según su canal.
 * - voice: conferencia (ADR 0005); el teléfono del navegador contesta solo.
 * - chat: aceptar y entrar a la conversación como participante (ADR 0013).
 * - generic: aceptar, ver atributos, cerrar y completar (tareas pasivas, default).
 * - unsupported: todavía no se puede aceptar desde el clon (se puede rechazar).
 */
export type AcceptMode =
  | { kind: "voice" }
  | { kind: "chat" }
  | { kind: "generic" }
  | { kind: "unsupported"; reason: string };

const GENERIC = new Set(["default", "tarea_pasiva", "tarea_pasiva_in_progress"]);

const CHAT_LIKE = new Set(["chat", "sms", "chat_transfer", "video", "email", "offline_messages"]);

export function acceptModeFor(channel: string, attributes: Record<string, unknown> = {}): AcceptMode {
  if (channel === "voice") return { kind: "voice" };
  if (GENERIC.has(channel)) return { kind: "generic" };
  if (CHAT_LIKE.has(channel)) {
    // El clon entra a la conversación como participante (ADR 0013); sin
    // conversación asociada no hay dónde chatear.
    if (conversationSidOf(attributes)) return { kind: "chat" };
    return { kind: "unsupported", reason: "Este chat no tiene una conversación asociada." };
  }
  if (channel === "ivr-live-callback") {
    return { kind: "unsupported", reason: "Los callbacks del IVR llegan en M6." };
  }
  return { kind: "unsupported", reason: `El canal "${channel}" todavía no está soportado.` };
}

const LABELS: Record<string, string> = {
  voice: "Llamada",
  chat: "Chat",
  sms: "SMS",
  email: "Email",
  video: "Video",
  default: "Tarea",
  tarea_pasiva: "Tarea pasiva",
  tarea_pasiva_in_progress: "Tarea pasiva (en gestión)",
  chat_transfer: "Chat transferido",
  "ivr-live-callback": "Callback IVR",
  offline_messages: "Mensaje offline",
};

export function channelLabel(channel: string): string {
  return LABELS[channel] ?? channel;
}

/** Nombre de la tarea para la lista: el `name` de sus atributos o, si no, quién llama. */
export function taskTitle(task: Pick<TaskView, "attributes" | "channel" | "taskSid">): string {
  const a = task.attributes;
  for (const key of ["name", "customerName", "from", "caller"]) {
    const value = a[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return `${channelLabel(task.channel)} ${task.taskSid.slice(-6)}`;
}

export const STATUS_LABELS: Record<TaskView["status"], string> = {
  pending: "Ofrecida",
  accepted: "Activa",
  wrapping: "En cierre",
};

/** "m:ss" o "h:mm:ss". */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
