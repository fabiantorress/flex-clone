import { useState } from "react";
import { cn } from "../../../lib/utils";
import type { TaskView } from "../../../session/workerConnection";
import { SkillManager } from "../SkillManager";
import { ActionsPanel } from "./ActionsPanel";
import { InteractionsCard } from "./InteractionsCard";

type Tab = "overview" | "chat" | "skills" | "tools";

const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "chat", label: "Historial - Chat" },
  { id: "skills", label: "Canales y Tareas" },
  { id: "tools", label: "Tools" },
];

/**
 * Panel de la derecha de callcentrever2 (TaskManagerContainer), que ocupa el
 * lugar del CRM de Flex: Overview (interacciones y acciones), Historial - Chat,
 * Canales y Tareas, y Tools.
 */
export function TaskManagerPanel({ task }: { task?: TaskView }) {
  const [tab, setTab] = useState<Tab>("overview");
  if (!task) return null;

  return (
    <div className="flex h-full min-h-0 flex-col px-4 pt-3 sm:px-6">
      <div className="flex gap-1 overflow-x-auto border-b border-border" role="tablist">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-4 pb-2.5 pt-1 text-base transition",
              tab === id ? "border-[#7585ff] text-[#7585ff]" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-auto py-5">
        {tab === "overview" && (
          <div className="flex flex-col gap-4">
            <InteractionsCard task={task} />
            <ActionsPanel task={task} />
          </div>
        )}
        {tab === "chat" && <Pending what="El historial de chats del cliente" />}
        {tab === "skills" && <SkillManager />}
        {tab === "tools" && <Pending what="Las herramientas (Call Balancer, File Search, Transcripts, Grabaciones…)" />}
      </div>
    </div>
  );
}

function Pending({ what }: { what: string }) {
  return (
    <p className="rounded-lg border border-border p-6 text-sm text-muted-foreground">
      {what} todavía no está portado al clon. Mientras tanto, se usa desde Flex.
    </p>
  );
}
