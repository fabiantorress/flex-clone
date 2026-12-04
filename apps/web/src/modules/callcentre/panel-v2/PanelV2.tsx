import type { InteractionsResponse } from "@flex-clone/shared";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Armchair,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  KeyRound,
  Link2,
  Loader2,
  Mail,
  MessageCircle,
  MessageSquareText,
  MoreHorizontal,
  MoveRight,
  Phone,
  StickyNote,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../../components/ui/dropdown-menu";
import { useConfig } from "../../../config/config";
import { cn } from "../../../lib/utils";
import { useSession } from "../../../session/SessionProvider";
import type { TaskView } from "../../../session/workerConnection";
import { buildActionList, type PanelAction } from "../panel/actions";
import { InfoSection } from "../panel/InfoSection";
import { CLOSURE_ACTIONS, customerSummary, QUICK_ACTIONS } from "./customer";

const ICONS: Record<string, LucideIcon> = {
  Callback: Phone,
  whatsapp_dispatch: MessageCircle,
  SMS_Out: MessageSquareText,
  Email_Dispatch: Mail,
  Send_PIN: KeyRound,
  Move_to_In_Progress: MoveRight,
  Task_Scheduling: CalendarClock,
  bench: Armchair,
  add_credit_card: CreditCard,
  CRM_Note: StickyNote,
  clientToTask: Link2,
};

const SHORT_LABELS: Record<string, string> = {
  Callback: "Llamar",
  whatsapp_dispatch: "WhatsApp",
  SMS_Out: "SMS",
  Email_Dispatch: "Email",
  Send_PIN: "PIN",
};

/**
 * PROTOTIPO del rediseño del panel de callcentrever2 (ver `/panel-v2`): ficha
 * del cliente siempre visible, bloque de cierre con lo obligatorio, acciones
 * agrupadas e historial compacto. "Canales y Tareas" y "Herramientas" pasan a
 * la barra lateral.
 */
export function PanelV2({ task }: { task?: TaskView }) {
  const { tenant } = useConfig();
  const [sheet, setSheet] = useState<PanelAction | null>(null);
  const actions = useMemo(
    () => (task ? buildActionList(task.attributes, tenant.id) : []),
    [task, tenant.id],
  );
  if (!task) return null;

  const keys = new Set(actions.map((a) => a.key));
  const quick = actions.filter((a) => QUICK_ACTIONS.includes(a.key));
  const more = actions.filter(
    (a) => !QUICK_ACTIONS.includes(a.key) && !CLOSURE_ACTIONS.includes(a.key) && !["client", "task", "context"].includes(a.key),
  );

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-auto p-4 sm:p-6">
        <CustomerCard task={task} onLink={() => setSheet(actions.find((a) => a.key === "clientToTask") ?? null)} />
        {CLOSURE_ACTIONS.some((k) => keys.has(k)) && (
          <ClosureBlock key={task.taskSid} hasMotive={keys.has("Motive")} hasNote={keys.has("Task_Note")} />
        )}
        {(quick.length > 0 || more.length > 0) && <QuickActions quick={quick} more={more} onOpen={setSheet} />}
        <BottomTabs task={task} />
      </div>
      {sheet && <ActionSheet action={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}

function CustomerCard({ task, onLink }: { task: TaskView; onLink: () => void }) {
  const c = customerSummary(task.attributes.client);
  const [open, setOpen] = useState(false);

  if (!c.identified) {
    return (
      <section className="flex items-center gap-4 rounded-lg border border-dashed border-input bg-card p-4">
        <UserRound className="size-9 shrink-0 rounded-full bg-accent p-2 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Cliente no identificado</p>
          <p className="text-sm text-muted-foreground">Relaciona la tarea con un cliente para ver sus datos e historial.</p>
        </div>
        <button type="button" onClick={onLink} className="shrink-0 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">
          Relacionar cliente
        </button>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-start gap-4">
        <UserRound className="size-10 shrink-0 rounded-full bg-accent p-2 text-link" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h3 className="text-lg font-semibold">{c.name ?? "Sin nombre"}</h3>
            <span className="text-sm text-muted-foreground">ID {c.id}</span>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {c.phones.map((p) => (
              <span key={p} className="flex items-center gap-1.5"><Phone className="size-3.5 text-muted-foreground" />{p}</span>
            ))}
            {c.email && <span className="flex items-center gap-1.5"><Mail className="size-3.5 text-muted-foreground" />{c.email}</span>}
          </div>
          {c.highlights.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {c.highlights.map((h) => (
                <span key={h.label} className="rounded-full border border-border px-2 py-0.5 text-xs">
                  <span className="text-muted-foreground">{h.label}:</span> {h.value}
                </span>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-sm text-link hover:bg-accent"
        >
          {open ? "Ocultar" : "Ver todo"} <ChevronDown className={cn("size-4 transition", open && "rotate-180")} />
        </button>
      </div>
      {open && (
        <div className="mt-4 border-t border-border pt-4">
          <InfoSection title="Datos del cliente" data={task.attributes.client} sortAsClient />
        </div>
      )}
    </section>
  );
}

/** Motivos de ejemplo hasta portar `motive/pull-motive-v2`. */
const SAMPLE_MOTIVES: Record<string, string[]> = {
  Recargas: ["No llegó la recarga", "Recarga duplicada", "Consulta de saldo"],
  Envíos: ["Demora en la entrega", "Dirección incorrecta"],
  Remesas: ["Estado de la remesa", "Remesa retenida"],
  Otro: [],
};

function ClosureBlock({ hasMotive, hasNote }: { hasMotive: boolean; hasNote: boolean }) {
  const [motive, setMotive] = useState("");
  const [submotive, setSubmotive] = useState("");
  const [note, setNote] = useState("");
  const subs = SAMPLE_MOTIVES[motive] ?? [];
  const missing = [
    hasMotive && !motive ? "motivo" : null,
    hasMotive && subs.length > 0 && !submotive ? "submotivo" : null,
  ].filter(Boolean) as string[];

  const select =
    "h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Cierre de la tarea</h3>
        {missing.length > 0 ? (
          <span className="flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-xs text-warning">
            <AlertTriangle className="size-3" /> Falta {missing.join(" y ")}
          </span>
        ) : (
          <span className="flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-xs text-success">
            <CheckCircle2 className="size-3" /> Lista para completar
          </span>
        )}
        <span className="ml-auto text-[11px] text-muted-foreground">Prototipo · motivos de ejemplo</span>
      </div>
      {hasMotive && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            <span className="mb-1 block text-muted-foreground">Motivo</span>
            <select className={select} value={motive} onChange={(e) => { setMotive(e.target.value); setSubmotive(""); }}>
              <option value="">Selecciona…</option>
              {Object.keys(SAMPLE_MOTIVES).map((m) => <option key={m}>{m}</option>)}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-muted-foreground">Submotivo</span>
            <select className={select} value={submotive} disabled={subs.length === 0} onChange={(e) => setSubmotive(e.target.value)}>
              <option value="">{subs.length === 0 ? "No aplica" : "Selecciona…"}</option>
              {subs.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
        </div>
      )}
      {hasNote && (
        <label className="mt-3 block text-sm">
          <span className="mb-1 block text-muted-foreground">Nota de la tarea</span>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Qué se hizo, qué quedó pendiente…"
            className="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
      )}
    </section>
  );
}

function QuickActions({
  quick,
  more,
  onOpen,
}: {
  quick: PanelAction[];
  more: PanelAction[];
  onOpen: (a: PanelAction) => void;
}) {
  return (
    <section className="flex flex-wrap gap-2">
      {quick.map((a) => {
        const Icon = ICONS[a.key] ?? MessageCircle;
        return (
          <button
            key={a.key}
            type="button"
            title={a.title}
            onClick={() => onOpen(a)}
            className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm hover:border-input hover:bg-accent"
          >
            <Icon className="size-4 text-link" /> {SHORT_LABELS[a.key] ?? a.title}
          </button>
        );
      })}
      {more.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm hover:border-input hover:bg-accent">
            <MoreHorizontal className="size-4" /> Más
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {more.map((a) => {
              const Icon = ICONS[a.key] ?? MoreHorizontal;
              return (
                <DropdownMenuItem key={a.key} onSelect={() => onOpen(a)}>
                  <Icon /> {a.title}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </section>
  );
}

function ActionSheet({ action, onClose }: { action: PanelAction; onClose: () => void }) {
  const Icon = ICONS[action.key] ?? MoreHorizontal;
  return (
    <div className="absolute inset-0 z-20 flex justify-end bg-black/40" onClick={onClose}>
      <aside
        role="dialog"
        aria-label={action.title}
        className="flex h-full w-full max-w-md flex-col border-l border-border bg-background shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center gap-3 border-b border-border px-5 py-4">
          <Icon className="size-5 text-link" />
          <h3 className="flex-1 font-semibold">{action.title}</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded p-1 hover:bg-accent">
            <X className="size-4" />
          </button>
        </header>
        <div className="p-5 text-sm text-muted-foreground">
          Prototipo: aquí va el formulario de "{action.title}", que se porta en la próxima fase. Se abre
          como panel lateral para no perder de vista la ficha del cliente ni el chat.
        </div>
      </aside>
    </div>
  );
}

function BottomTabs({ task }: { task: TaskView }) {
  const [tab, setTab] = useState<"history" | "details">("history");
  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="flex gap-4 border-b border-border px-4" role="tablist">
        {([["history", "Historial"], ["details", "Detalles de la tarea"]] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn("-mb-px border-b-2 py-2.5 text-sm font-medium", tab === id ? "border-link text-link" : "border-transparent text-muted-foreground hover:text-foreground")}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="p-4">
        {tab === "history" ? (
          <History task={task} />
        ) : (
          <div className="space-y-6">
            <InfoSection title="Tarea" data={task.attributes.task} />
            <InfoSection title="Información contextual" data={task.attributes.context} />
          </div>
        )}
      </div>
    </section>
  );
}

function History({ task }: { task: TaskView }) {
  const { bff } = useSession();
  const [open, setOpen] = useState<number | null>(null);
  const query = useQuery({
    queryKey: ["interactions", task.taskSid],
    queryFn: () => bff.post<InteractionsResponse>(`/api/tasks/${task.taskSid}/interactions`),
    enabled: task.status !== "pending",
    refetchOnWindowFocus: false,
    retry: 1,
  });

  if (query.isLoading) return <Loader2 className="size-5 animate-spin text-muted-foreground" />;
  if (query.isError) return <p className="text-sm text-muted-foreground">No se pudo obtener el historial.</p>;
  if (!query.data?.hasClient) return <p className="text-sm text-muted-foreground">Sin cliente identificado, no hay historial.</p>;
  if (query.data.interactions.length === 0) {
    return <p className="text-sm text-muted-foreground">No existen interacciones previas con el cliente.</p>;
  }
  return (
    <ol className="space-y-1">
      {query.data.interactions.map(({ interaction }, i) => {
        const v = (k: string) => (interaction[k] === undefined || interaction[k] === null ? "" : String(interaction[k]));
        return (
          <li key={i} className="rounded-md border border-transparent hover:border-border">
            <button type="button" onClick={() => setOpen(open === i ? null : i)} className="flex w-full items-center gap-3 px-2 py-2 text-left text-sm">
              <span className="size-2 shrink-0 rounded-full bg-link" />
              <span className="w-32 shrink-0 tabular-nums text-muted-foreground">{v("interaction_timestamp")}</span>
              <span className="min-w-0 flex-1 truncate">
                {[v("channel") || v("taskType"), v("agent"), [v("motive"), v("submotive")].filter(Boolean).join(" / ")].filter(Boolean).join(" · ")}
              </span>
              <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition", open === i && "rotate-180")} />
            </button>
            {open === i && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 px-7 pb-3 text-xs">
                {Object.entries(interaction).filter(([k]) => k !== "id").map(([k, val]) => (
                  <div key={k} className="min-w-0"><dt className="font-semibold">{k}</dt><dd className="truncate text-muted-foreground" title={String(val ?? "")}>{String(val ?? "") || "—"}</dd></div>
                ))}
              </dl>
            )}
          </li>
        );
      })}
    </ol>
  );
}
