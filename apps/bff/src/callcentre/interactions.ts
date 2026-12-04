/**
 * Últimas interacciones del cliente (tarjeta del Overview de callcentrever2).
 * Portado de `serverlesscallcentrever2/functions/interactions/pull-interaction.js`
 * y de `components/interactions/interactions.js`: el BFF arma la consulta con
 * los atributos de la tarea (no con lo que mande el navegador) y llama al mismo
 * Lambda (URL_INTERACTION_PULL con AWS_API_KEY).
 */

export const NUMBER_OF_INTERACTIONS = 10;

export interface InteractionQuery {
  userId: string | number | undefined;
  phoneNumber: string;
  email: string;
  direction: string;
  agent: string;
  motive: string;
  channel: string;
  taskType: string;
  workerSID: string;
  taskId: string;
}

type Attrs = Record<string, unknown>;
const obj = (v: unknown): Attrs => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Attrs) : {});
const str = (v: unknown): string => (typeof v === "string" || typeof v === "number" ? String(v) : "");

/** userID del cliente, o accountId en tareas viejas (getClientUserId del plugin). */
export function clientUserId(client: unknown): string | number | undefined {
  const c = obj(client);
  const id = c.userID ?? c.accountId;
  return typeof id === "string" || typeof id === "number" ? id : undefined;
}

/** null si la tarea no tiene cliente: el plugin no muestra la tarjeta en ese caso. */
export function buildInteractionQuery(
  attributes: Attrs,
  taskSid: string,
  workerSid: string,
): InteractionQuery | null {
  if (!attributes.client) return null;
  const client = obj(attributes.client);
  const phones = Array.isArray(client.contact_telephone) ? client.contact_telephone : [];
  const taskType = str(obj(attributes.task).type);
  return {
    userId: clientUserId(client),
    phoneNumber: phones.length > 0 ? str(phones[0]) : "",
    email: str(client.email),
    direction: str(obj(attributes.context).direction),
    agent: "",
    motive: "",
    channel: taskType,
    taskType,
    workerSID: workerSid,
    taskId: taskSid,
  };
}

export interface InteractionRecord {
  interaction: Record<string, unknown>;
  foundBy: string;
}

/** Lo que devuelve el Lambda: `{ interactions: [...] }` o `{ errorMessage }`. */
export function parseInteractions(body: unknown): InteractionRecord[] {
  const b = obj(body);
  if (b.errorMessage) throw new Error("El servicio de interacciones devolvió un error");
  const list = Array.isArray(b.interactions) ? b.interactions : [];
  return list
    .map((item) => obj(item))
    .map((item) => ({ interaction: obj(item.interaction), foundBy: str(item.foundBy) }));
}
