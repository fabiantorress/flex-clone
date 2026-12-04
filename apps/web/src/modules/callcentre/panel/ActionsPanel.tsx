import {
  Armchair,
  CalendarClock,
  ChevronsLeft,
  ChevronsRight,
  ClipboardList,
  CreditCard,
  Gift,
  Info,
  KeyRound,
  Link2,
  Mail,
  MessageCircle,
  MessageSquareText,
  MoveRight,
  Package,
  Phone,
  Search,
  StickyNote,
  Tag,
  User,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useConfig } from "../../../config/config";
import { cn } from "../../../lib/utils";
import type { TaskView } from "../../../session/workerConnection";
import { buildActionList, type PanelAction } from "./actions";
import { InfoSection } from "./InfoSection";

const ICONS: Record<string, LucideIcon> = {
  client: User,
  task: ClipboardList,
  context: Info,
  orderInfo: Package,
  clientToTask: Link2,
  promotionTiles: Gift,
  Callback: Phone,
  CRM_Note: StickyNote,
  Task_Note: StickyNote,
  Email_Dispatch: Mail,
  Motive: Tag,
  Move_to_In_Progress: MoveRight,
  SMS_Out: MessageSquareText,
  Task_Scheduling: CalendarClock,
  Send_PIN: KeyRound,
  add_credit_card: CreditCard,
  whatsapp_dispatch: MessageCircle,
  bench: Armchair,
};

/**
 * Barra "Acciones" del Overview con buscador (Ctrl/⌘+K) y el contenido de la
 * acción elegida, como en el plugin. Se colapsa a solo íconos.
 */
export function ActionsPanel({ task }: { task: TaskView }) {
  const { tenant } = useConfig();
  const actions = useMemo(() => buildActionList(task.attributes, tenant.id), [task.attributes, tenant.id]);
  const [selected, setSelected] = useState<string>("client");
  const [expanded, setExpanded] = useState(true);
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setExpanded(true);
        requestAnimationFrame(() => searchRef.current?.focus());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const visible = search
    ? actions.filter((a) => a.title.toLowerCase().includes(search.toLowerCase()))
    : actions;
  const current = actions.find((a) => a.key === selected) ?? actions[0];

  return (
    <div className="flex min-h-[28rem] overflow-hidden rounded-lg border border-border bg-background">
      <nav
        aria-label="Acciones"
        className={cn("flex shrink-0 flex-col border-r border-border py-3", expanded ? "w-64" : "w-14")}
      >
        <div className={cn("mb-2 flex items-center px-3", expanded ? "justify-between" : "justify-center")}>
          {expanded && <span className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Acciones</span>}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? "Colapsar acciones" : "Expandir acciones"}
            className="flex size-7 items-center justify-center rounded border border-border hover:bg-accent"
          >
            {expanded ? <ChevronsLeft className="size-4" /> : <ChevronsRight className="size-4" />}
          </button>
        </div>
        {expanded && (
          <div className="relative mx-3 mb-2">
            <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar"
              aria-label="Buscar acción"
              className="h-8 w-full rounded border border-border bg-background pl-7 pr-12 text-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
            <kbd className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded border border-border px-1 text-[10px] text-muted-foreground">
              Ctrl K
            </kbd>
          </div>
        )}
        <ul className="min-h-0 flex-1 space-y-0.5 overflow-auto px-2">
          {visible.map((action) => (
            <ActionItem
              key={action.key}
              action={action}
              expanded={expanded}
              active={action.key === current?.key}
              onClick={() => setSelected(action.key)}
            />
          ))}
          {visible.length === 0 && <li className="px-2 py-1 text-xs text-muted-foreground">Sin resultados</li>}
        </ul>
      </nav>

      <div className="min-w-0 flex-1 overflow-auto p-5">
        {current && <ActionContent action={current} task={task} />}
      </div>
    </div>
  );
}

function ActionItem({
  action,
  expanded,
  active,
  onClick,
}: {
  action: PanelAction;
  expanded: boolean;
  active: boolean;
  onClick: () => void;
}) {
  const Icon = ICONS[action.key] ?? ClipboardList;
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        title={action.title}
        aria-current={active ? "true" : undefined}
        className={cn(
          "flex w-full items-center gap-2.5 rounded border px-2 py-1.5 text-left text-sm transition",
          active ? "border-input bg-popover font-medium" : "border-transparent hover:bg-accent/60",
          !expanded && "justify-center",
        )}
      >
        <Icon className="size-4 shrink-0 text-muted-foreground" />
        {expanded && <span className="min-w-0 flex-1 truncate">{action.title}</span>}
      </button>
    </li>
  );
}

function ActionContent({ action, task }: { action: PanelAction; task: TaskView }) {
  const a = task.attributes;
  switch (action.key) {
    case "client":
      return <InfoSection title={action.title} data={a.client} sortAsClient />;
    case "task":
      return <InfoSection title={action.title} data={a.task} />;
    case "context":
      return <InfoSection title={action.title} data={a.context} />;
    default:
      return (
        <section>
          <h3 className="mb-2 text-base font-bold">{action.title}</h3>
          <p className="text-sm text-muted-foreground">
            Esta acción todavía no está portada al clon. Mientras tanto, se hace desde Flex.
          </p>
        </section>
      );
  }
}
