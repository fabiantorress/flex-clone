import { SLOTS } from "@flex-clone/shared";
import { Check, ClipboardCheck, Inbox, MessageSquare, Phone, X, type LucideIcon } from "lucide-react";
import { Slot } from "../core/extensions";
import { cn } from "../lib/utils";
import type { TaskView } from "../session/workerConnection";
import { acceptModeFor, channelLabel, formatElapsed, STATUS_LABELS, taskTitle } from "./channels";
import { useTasks } from "./TasksProvider";
import { useNow } from "./useNow";

const ICONS: Record<string, LucideIcon> = {
  voice: Phone,
  chat: MessageSquare,
  sms: MessageSquare,
  chat_transfer: MessageSquare,
};

/** Lista de tareas, como la de Flex: ofrecidas arriba con aceptar y rechazar redondos. */
export function TaskList() {
  const { tasks, selected } = useTasks();
  const ordered = [
    ...tasks.filter((t) => t.status === "pending"),
    ...tasks.filter((t) => t.status !== "pending"),
  ];

  return (
    <section className="flex min-h-0 flex-1 flex-col bg-card" aria-label="Tareas">
      <h2 className="flex h-[38px] shrink-0 items-center justify-between border-b border-border px-4 text-sm">
        <span>Todas las tareas</span>
        {ordered.length > 0 && <span className="text-xs text-muted-foreground">{ordered.length}</span>}
      </h2>
      {ordered.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
          <Inbox className="size-8 opacity-50" />
          No tienes tareas asignadas
        </div>
      ) : (
        <ul className="min-h-0 flex-1 overflow-auto">
          {ordered.map((task) => (
            <TaskListItem key={task.reservationSid} task={task} selected={task.taskSid === selected?.taskSid} />
          ))}
        </ul>
      )}
    </section>
  );
}

function TaskListItem({ task, selected }: { task: TaskView; selected: boolean }) {
  const { run, busy } = useTasks();
  const now = useNow();
  const Icon = ICONS[task.channel] ?? ClipboardCheck;
  const mode = acceptModeFor(task.channel, task.attributes);
  const pending = task.status === "pending";
  const isBusy = busy[task.reservationSid] ?? false;
  const canAccept = mode.kind !== "unsupported";

  return (
    <li
      className={cn(
        "relative flex min-h-[52px] items-center gap-3 border-b border-border px-2 py-2",
        selected ? "bg-accent" : "hover:bg-accent/60",
        !pending && "cursor-pointer",
        selected && "before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-link",
      )}
      onClick={pending ? undefined : () => void run("SelectTask", { taskSid: task.taskSid })}
      aria-current={selected ? "true" : undefined}
    >
      <span className="flex size-9 shrink-0 items-center justify-center">
        <Icon className={cn("size-5", pending ? "text-warning" : "text-foreground")} aria-label={channelLabel(task.channel)} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold" title={taskTitle(task)}>
          {taskTitle(task)}
        </p>
        {pending ? (
          <p className="truncate text-xs text-muted-foreground">{STATUS_LABELS[task.status]}</p>
        ) : (
          <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
            <span className={cn("size-2 shrink-0 rounded-full", task.status === "accepted" ? "bg-success" : "bg-warning")} />
            <span className="tabular-nums">{formatElapsed(now - task.reservedAt)}</span> |{" "}
            <span className="truncate">{task.status === "wrapping" ? STATUS_LABELS.wrapping : task.queueName}</span>
          </p>
        )}
        {pending && !canAccept && <p className="truncate text-[11px] text-warning" title={mode.reason}>{mode.reason}</p>}
        <Slot name={SLOTS.TaskListItem} props={{ task }} />
      </div>

      {pending && (
        <div className="flex shrink-0 items-center gap-2 pr-1">
          <button
            type="button"
            aria-label={`Aceptar ${channelLabel(task.channel).toLowerCase()}`}
            title={canAccept ? "Aceptar" : mode.reason}
            disabled={isBusy || !canAccept}
            onClick={() => void run("AcceptTask", { reservationSid: task.reservationSid }, task.reservationSid)}
            className="flex size-7 items-center justify-center rounded-full bg-success text-background transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Check className="size-4" strokeWidth={3} />
          </button>
          <button
            type="button"
            aria-label={`Rechazar ${channelLabel(task.channel).toLowerCase()}`}
            title="Rechazar"
            disabled={isBusy}
            onClick={() => void run("RejectTask", { reservationSid: task.reservationSid }, task.reservationSid)}
            className="flex size-7 items-center justify-center rounded-full bg-destructive text-background transition hover:brightness-110 disabled:opacity-40"
          >
            <X className="size-4" strokeWidth={3} />
          </button>
        </div>
      )}
    </li>
  );
}
