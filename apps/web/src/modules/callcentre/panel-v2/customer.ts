/** Resumen del cliente para la ficha del panel v2, a partir de `attributes.client`. */

type Attrs = Record<string, unknown>;
const obj = (v: unknown): Attrs => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Attrs) : {});

/** Algunos campos vienen como `{ order, value }`. */
function unwrap(v: unknown): unknown {
  const o = obj(v);
  return "value" in o && "order" in o ? o.value : v;
}

function text(v: unknown): string | null {
  const value = unwrap(v);
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "Sí" : "No";
  return null;
}

function list(v: unknown): string[] {
  const value = unwrap(v);
  if (Array.isArray(value)) return value.map(text).filter((x): x is string => Boolean(x));
  const single = text(value);
  return single ? [single] : [];
}

export interface CustomerSummary {
  identified: boolean;
  name: string | null;
  id: string | null;
  phones: string[];
  email: string | null;
  /** Otros datos destacados (país, confiabilidad…), en el orden del plugin. */
  highlights: { label: string; value: string }[];
}

const HIGHLIGHTS: { keys: string[]; label: string }[] = [
  { keys: ["País", "country"], label: "País" },
  { keys: ["Confiabilidad"], label: "Confiabilidad" },
  { keys: ["tuBolsillo Habilitado"], label: "tuBolsillo" },
];

export function customerSummary(client: unknown): CustomerSummary {
  const c = obj(client);
  const first = text(c.Nombre) ?? text(c.name);
  const last = text(c.Apellidos) ?? text(c.lastName);
  const id = text(c.userID) ?? text(c.accountId);
  const highlights = HIGHLIGHTS.flatMap(({ keys, label }) => {
    const value = keys.map((k) => text(c[k])).find(Boolean);
    return value ? [{ label, value }] : [];
  });
  return {
    identified: Boolean(id),
    name: [first, last].filter(Boolean).join(" ") || null,
    id,
    phones: list(c.contact_telephone),
    email: text(c.email),
    highlights,
  };
}

/** Acciones de comunicación (botones rápidos) y de gestión (menú "Más"). */
export const QUICK_ACTIONS = ["Callback", "whatsapp_dispatch", "SMS_Out", "Email_Dispatch", "Send_PIN"];
export const CLOSURE_ACTIONS = ["Motive", "Task_Note"];
