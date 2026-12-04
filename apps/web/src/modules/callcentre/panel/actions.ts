/**
 * Lista de acciones del panel (barra "Acciones" del Overview), portada de
 * `callcentrever2/components/TaskActions`: primero las de información de la
 * tarea y después las `task_actions` de los atributos, ordenadas por `order`,
 * con su `action_title`.
 */

export type ActionKey = string;

export interface PanelAction {
  key: ActionKey;
  title: string;
  /** Ya portada al clon. Las demás muestran un aviso. */
  ready: boolean;
}

/** Títulos por defecto (los del plugin) si la tarea no trae `action_title`. */
export const ACTION_TITLES: Record<string, string> = {
  client: "Cliente",
  task: "Tarea",
  context: "Información contextual",
  orderInfo: "Detalles de Orden",
  clientToTask: "Relacionar cliente a tarea",
  promotionTiles: "Promociones del cliente",
  Callback: "Llamar al Cliente",
  CRM_Note: "Nota para CRM",
  Task_Note: "Nota asociada a la tarea",
  Email_Dispatch: "Enviar Email",
  Motive: "Motivo de la interacción",
  Move_to_In_Progress: "Mover Tarea a cola En Gestion",
  SMS_Out: "Enviar SMS",
  Task_Scheduling: "Agendamiento de Tareas a momentos futuros",
  Send_PIN: "Enviar PIN al cliente",
  add_credit_card: "Agregar medio de pago",
  whatsapp_dispatch: "Enviar WhatsApp",
  bench: "Bench",
};

/** Acciones ya portadas. */
export const READY_ACTIONS = new Set(["client", "task", "context"]);

type Attrs = Record<string, unknown>;
const obj = (v: unknown): Attrs => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Attrs) : {});

export function clientUserId(client: unknown): string | number | undefined {
  const c = obj(client);
  const id = c.userID ?? c.accountId;
  return typeof id === "string" || typeof id === "number" ? id : undefined;
}

export function buildActionList(attributes: Attrs, tenantId: string): PanelAction[] {
  const action = (key: string, title?: unknown): PanelAction => ({
    key,
    title: (typeof title === "string" && title.trim()) || ACTION_TITLES[key] || key,
    ready: READY_ACTIONS.has(key),
  });

  const defaults: PanelAction[] = [action("client"), action("task"), action("context")];
  if (obj(attributes.task).orderID) defaults.push(action("orderInfo"));
  // En el plugin también aparece si el agente modificó los datos del cliente en esta tarea.
  if (!clientUserId(attributes.client)) defaults.push(action("clientToTask"));
  if (clientUserId(attributes.client) && tenantId !== "acuba") defaults.push(action("promotionTiles"));

  const taskActions = Object.entries(obj(attributes.task_actions))
    .sort(([, a], [, b]) => (Number(obj(a).order) || Infinity) - (Number(obj(b).order) || Infinity))
    .map(([key, value]) => action(key, obj(value).action_title));

  return [...defaults, ...taskActions];
}

/** Orden de los datos del cliente: los más importantes primero (como el plugin). */
const CLIENT_INFO_ORDER = [
  ["userID", "accountId"],
  ["Nombre", "name"],
  ["Apellidos", "lastName"],
  ["contact_telephone"],
  ["email"],
  ["País"],
  ["Confiabilidad"],
  ["tuBolsillo Habilitado"],
];

export function clientInfoRank(key: string): number {
  const rank = CLIENT_INFO_ORDER.findIndex((group) => group.includes(key));
  return rank === -1 ? CLIENT_INFO_ORDER.length : rank;
}
