import { Fragment, type ReactNode } from "react";
import { clientInfoRank } from "./actions";

/**
 * Datos de un bloque de atributos (cliente, tarea, contexto), como la vista
 * Info del plugin: cada clave como título y su valor debajo; los objetos se
 * anidan, `{ order, value }` respeta su orden y `link_mode` no se muestra.
 */
export function InfoSection({
  title,
  data,
  sortAsClient = false,
}: {
  title: string;
  data: unknown;
  sortAsClient?: boolean;
}) {
  const empty = data === undefined || data === null || (typeof data === "object" && Object.keys(data as object).length === 0);
  return (
    <section>
      <h3 className="mb-4 text-base font-bold">{title}</h3>
      {empty ? (
        <p className="text-sm text-muted-foreground">No hay datos.</p>
      ) : (
        <div className="flex flex-col gap-3 text-sm">{renderValue(data, 1, sortAsClient)}</div>
      )}
    </section>
  );
}

type Entry = [string, unknown];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function orderedEntries(record: Record<string, unknown>, sortAsClient: boolean): Entry[] {
  const entries = Object.entries(record).filter(([key]) => key !== "link_mode");
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => {
      if (sortAsClient) {
        const byRank = clientInfoRank(a.entry[0]) - clientInfoRank(b.entry[0]);
        if (byRank !== 0) return byRank;
      }
      const orderOf = (v: unknown) => (isRecord(v) && typeof v.order === "number" ? v.order : Infinity);
      const byOrder = orderOf(a.entry[1]) - orderOf(b.entry[1]);
      return byOrder !== 0 && Number.isFinite(byOrder) ? byOrder : a.index - b.index;
    })
    .map(({ entry }) => entry);
}

function renderValue(value: unknown, level: number, sortAsClient = false): ReactNode {
  if (Array.isArray(value)) {
    return value.map((item, i) => <Fragment key={i}>{renderValue(item, level)}</Fragment>);
  }
  if (isRecord(value)) {
    // `{ order, value }`: el valor con su posición.
    if ("value" in value && "order" in value) return renderValue(value.value, level);
    return orderedEntries(value, sortAsClient && level === 1).map(([key, v]) => (
      <div key={key} className={level > 1 ? "pl-4" : undefined}>
        <p className="mb-0.5 font-medium text-link">{key}</p>
        <div className="flex flex-col gap-1 break-words">{renderValue(v, level + 1)}</div>
      </div>
    ));
  }
  if (typeof value === "boolean") return <p>{value ? "Sí" : "No"}</p>;
  if (typeof value === "string" || typeof value === "number") {
    const text = String(value);
    if (/^https?:\/\/\S+$/.test(text)) {
      return (
        <a href={text} target="_blank" rel="noreferrer" className="break-all underline">
          {text}
        </a>
      );
    }
    return <p className="whitespace-pre-wrap">{text || "—"}</p>;
  }
  return null;
}
