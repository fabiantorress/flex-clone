/**
 * Conversación de una tarea de chat: `conversationSid` (Send to Flex con
 * Conversations), `conversation_sid` o, en tareas viejas, `channelSid`.
 */
export function conversationSidOf(attributes: Record<string, unknown>): string | undefined {
  for (const key of ["conversationSid", "conversation_sid", "channelSid"]) {
    const value = attributes[key];
    if (typeof value === "string" && /^CH[0-9a-f]{32}$/.test(value)) return value;
  }
  return undefined;
}

/**
 * Fragmentos que identifican al asistente virtual como autor de un mensaje
 * (los mismos que usa la consola de emergencia por defecto).
 */
export const BOT_AUTHOR_FRAGMENTS = ["bot", "assistant", "asistente", "virtual", "ivr"];

export function isBotAuthor(author: string | null | undefined): boolean {
  const lower = (author ?? "").toLowerCase();
  return BOT_AUTHOR_FRAGMENTS.some((fragment) => lower.includes(fragment));
}
