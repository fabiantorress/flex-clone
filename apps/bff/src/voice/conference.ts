export { conversationSidOf } from "@flex-clone/shared";
import { HttpError } from "../http/types";
import type { ParticipantRecord } from "../ports";

export interface ConferenceParticipants {
  worker: string;
  customer: string | null;
}

/**
 * Identifica a los participantes de la conferencia de una tarea de voz. El
 * worker es la llamada que el navegador dice tener (se verifica que esté en la
 * conferencia). El cliente es la llamada original de la tarea (`call_sid`, como
 * la deja "Send to Flex") o, si no se puede saber, el único otro participante.
 */
export function identifyParticipants(
  participants: readonly ParticipantRecord[],
  workerCallSid: string,
  taskCallSid: string | undefined,
): ConferenceParticipants {
  if (!participants.some((p) => p.callSid === workerCallSid)) {
    throw new HttpError(409, "not_in_conference", "Tu llamada no está en la conferencia de la tarea.");
  }
  const others = participants.filter((p) => p.callSid !== workerCallSid);
  const byCallSid = taskCallSid ? others.find((p) => p.callSid === taskCallSid) : undefined;
  const byLabel = others.find((p) => p.label === "customer");
  const customer = byCallSid ?? byLabel ?? (others.length === 1 ? others[0] : undefined);
  return { worker: workerCallSid, customer: customer?.callSid ?? null };
}

/**
 * Atributos de la tarea con la conferencia anotada como lo hace Flex:
 * `conference.sid` y `conference.participants.{worker, customer}` (ADR 0005).
 * Conserva todo lo demás, incluidos otros participantes ya anotados.
 */
export function withConference(
  attributes: Record<string, unknown>,
  conferenceSid: string,
  participants: ConferenceParticipants,
): Record<string, unknown> {
  const previous = (attributes.conference ?? {}) as {
    participants?: Record<string, unknown>;
    [key: string]: unknown;
  };
  return {
    ...attributes,
    conference: {
      ...previous,
      sid: conferenceSid,
      participants: {
        ...previous.participants,
        worker: participants.worker,
        ...(participants.customer ? { customer: participants.customer } : {}),
      },
    },
  };
}

/** Llamada del cliente según los atributos de la tarea. */
export function customerCallSid(attributes: Record<string, unknown>): string | undefined {
  const conference = attributes.conference as { participants?: { customer?: unknown } } | undefined;
  const fromConference = conference?.participants?.customer;
  if (typeof fromConference === "string") return fromConference;
  return typeof attributes.call_sid === "string" ? attributes.call_sid : undefined;
}
