import { SLOTS } from "@flex-clone/shared";
import { CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { Button } from "../components/ui/button";
import { ChatPanel } from "../chat/ChatPanel";
import { Slot } from "../core/extensions";
import { cn } from "../lib/utils";
import type { TaskView } from "../session/workerConnection";
import { CallControls } from "./CallControls";
import { acceptModeFor, channelLabel, formatElapsed, taskTitle } from "./channels";
import { useTasks } from "./TasksProvider";
import { useNow } from "./useNow";

type Tab = "main" | "info";

/**
 * La tarea seleccionada, como el canvas de Flex: encabezado con el estado
 * ("● Live | 05:42") y el botón rojo para terminar, y las pestañas del canal
 * (Chat o Llamada) e Info (atributos).
 */
export function TaskCanvas({ task }: { task: TaskView }) {
  const { run, busy } = useTasks();
  const now = useNow();
  const mode = acceptModeFor(task.channel, task.attributes);
  const isBusy = busy[task.reservationSid] ?? false;
  const mainLabel = mode.kind === "chat" ? "Chat" : mode.kind === "voice" ? "Llamada" : null;
  const [tab, setTab] = useState<Tab>(mainLabel ? "main" : "info");
  const slotProps = { task };

  const live = task.status === "accepted";
  const endLabel = mode.kind === "voice" ? "Colgar" : "Terminar";

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      <header className="border-b border-border px-4 pb-0 pt-3">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-semibold" title={taskTitle(task)}>
              {taskTitle(task)}
            </h2>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className={cn("size-2 rounded-full", live ? "bg-success" : "bg-warning")} />
              {live ? "En curso" : "En cierre"} | <span className="tabular-nums">{formatElapsed(now - task.reservedAt)}</span>
              <span className="hidden truncate xl:inline">· {channelLabel(task.channel)} · {task.queueName}</span>
            </p>
          </div>
          {live && (
            <Button
              variant="destructive"
              disabled={isBusy}
              onClick={() => void run("WrapupTask", { reservationSid: task.reservationSid }, task.reservationSid)}
            >
              {endLabel}
            </Button>
          )}
          {task.status === "wrapping" && (
            <Button
              disabled={isBusy}
              onClick={() => void run("CompleteTask", { reservationSid: task.reservationSid }, task.reservationSid)}
            >
              <CheckCircle2 /> Completar
            </Button>
          )}
        </div>
        <Slot name={SLOTS.TaskCanvasHeader} props={slotProps} />
        <div className="mt-2 flex gap-4" role="tablist">
          {mainLabel && <TabButton active={tab === "main"} onClick={() => setTab("main")}>{mainLabel}</TabButton>}
          <TabButton active={tab === "info"} onClick={() => setTab("info")}>Info</TabButton>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col">
        <Slot name={SLOTS.TaskCanvasBody} props={slotProps} />
        {tab === "main" && mode.kind === "chat" && <ChatPanel task={task} />}
        {tab === "main" && mode.kind === "voice" && (
          <div className="overflow-auto p-4">
            <CallControls task={task} />
          </div>
        )}
        {tab === "info" && <Info task={task} />}
        {task.status === "wrapping" && tab !== "main" && (
          <p className="px-4 pb-4 text-sm text-muted-foreground">
            La tarea está en cierre: registra lo que haga falta y luego complétala.
          </p>
        )}
      </div>
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "-mb-px border-b-2 px-1 pb-2 text-sm font-semibold transition",
        active ? "border-link text-link" : "border-transparent text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

/**
 * Pestaña Info, como la de Flex: contexto de la tarea (tipo, cuándo se creó la
 * reserva, prioridad, cola, SIDs) y contexto del cliente.
 */
export function infoSections(task: TaskView): { title: string; rows: [string, string][] }[] {
  const channelType = task.attributes.channelType;
  const name = task.attributes.name;
  return [
    {
      title: "Contexto de la tarea",
      rows: [
        ["Tipo de tarea", typeof channelType === "string" && channelType ? channelType : task.channel],
        [
          "Reserva creada el",
          new Date(task.reservedAt).toLocaleString("es", { dateStyle: "full", timeStyle: "long" }),
        ],
        ["Prioridad", String(task.priority)],
        ["Cola", task.queueName],
        ["Task Sid", task.taskSid],
        ["Reservation Sid", task.reservationSid],
      ],
    },
    {
      title: "Contexto del cliente",
      rows: [["Nombre / identificador del cliente", typeof name === "string" && name ? name : "—"]],
    },
  ];
}

function Info({ task }: { task: TaskView }) {
  return (
    <div className="min-h-0 flex-1 space-y-5 overflow-auto px-4 py-4">
      {infoSections(task).map((section) => (
        <section key={section.title}>
          <h3 className="mb-2 text-sm font-bold">{section.title}</h3>
          <dl className="space-y-0.5 text-xs">
            {section.rows.map(([label, value]) => (
              <div key={label} className="break-words">
                <dt className="inline">{label}: </dt>
                <dd className="inline">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
