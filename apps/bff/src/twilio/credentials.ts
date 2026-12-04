import { z } from "zod";

/**
 * Credenciales de Twilio de una instancia. Usan los mismos nombres de variable
 * que los serverless actuales, así se copian tal cual:
 * - ACCOUNT_SID, WORKSPACE_SID: `serverlesscallcentrever2`, `serverless-agent-stats`…
 * - TWILIO_API_KEY, TWILIO_API_SECRET: `serverless-agent-stats`, `serverless-callcentre-alerts`
 * - FLEX_AGENT_CONNECTION_SYNC_SERVICE_SID: `serverlesscallcentrever2` (map del heartbeat)
 * - CONVERSATION_SERVICE_SID: `serverlesscallcentrever2` (servicio de los chats)
 */
export const twilioSecretSchema = z.object({
  ACCOUNT_SID: z.string().startsWith("AC"),
  WORKSPACE_SID: z.string().startsWith("WS"),
  TWILIO_API_KEY: z.string().startsWith("SK"),
  TWILIO_API_SECRET: z.string().min(1),
  FLEX_AGENT_CONNECTION_SYNC_SERVICE_SID: z.string().startsWith("IS"),
  /** Servicio de Conversations de los chats (`serverlesscallcentrever2`). */
  CONVERSATION_SERVICE_SID: z.string().startsWith("IS"),
});

export type TwilioSecret = z.infer<typeof twilioSecretSchema>;

export function readTwilioSecret(env: NodeJS.ProcessEnv): TwilioSecret {
  const parsed = twilioSecretSchema.safeParse(env);
  if (!parsed.success) {
    // Solo los nombres de las claves que faltan o están mal, nunca los valores.
    const keys = Object.keys(parsed.error.flatten().fieldErrors).join(", ");
    throw new Error(`Faltan o son inválidas estas credenciales de Twilio: ${keys}`);
  }
  return parsed.data;
}
