import { Client, type Conversation } from "@twilio/conversations";

/**
 * Cliente de Conversations del agente. Entra a los chats como participante con
 * su identity, igual que en Flex, así que los mensajes salen con origen SDK
 * (los bridges como el de Telegram reenvían solo esos).
 */
export interface ChatClient {
  /** La conversación, cuando el agente ya es participante (reintenta unos segundos). */
  getConversation(conversationSid: string): Promise<Conversation>;
  updateToken(token: string): Promise<void>;
  shutdown(): void;
}

const ATTEMPTS = 8;
const DELAY_MS = 750;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function createChatClient(token: string): ChatClient {
  const client = new Client(token);
  const initialized = new Promise<void>((resolve, reject) => {
    client.once("initialized", () => resolve());
    client.once("initFailed", ({ error }) => reject(new Error(error?.message ?? "No se pudo iniciar el chat")));
  });
  initialized.catch((error) => console.error("Conversations", error));

  return {
    async getConversation(conversationSid) {
      await initialized;
      let lastError: unknown;
      for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
        try {
          return await client.getConversationBySid(conversationSid);
        } catch (error) {
          // Justo después de unirse, el SDK puede tardar un momento en verla.
          lastError = error;
          await sleep(DELAY_MS);
        }
      }
      throw lastError instanceof Error ? lastError : new Error("No se pudo abrir el chat");
    },
    async updateToken(newToken) {
      await client.updateToken(newToken);
    },
    shutdown: () => void client.shutdown(),
  };
}
