import { SLOTS } from "@flex-clone/shared";
import { Radio, Wrench } from "lucide-react";
import type { AppModule } from "../../core/extensions";
import { panelVariant } from "../../lib/panelVariant";
import type { TaskView } from "../../session/workerConnection";
import { HeartbeatRunner } from "./HeartbeatRunner";
import { TaskManagerPanel } from "./panel/TaskManagerPanel";
import { PanelV2 } from "./panel-v2/PanelV2";
import { ToolsView } from "./panel-v2/ToolsView";
import { VariantSwitch } from "./panel-v2/VariantSwitch";
import { SkillManager } from "./SkillManager";

/**
 * Port de `callcentrever2`. Se completa por hitos (Ronda 6, Q1): "Canales y
 * Tareas", el heartbeat y el panel de la derecha (Overview con interacciones y
 * acciones de información; el resto de las acciones y Tools, en fases
 * siguientes). El logo y los colores del tenant salen del config de la instancia.
 *
 * En `/panel-v2` se ve el prototipo del rediseño del panel para comparar.
 */
const isV2 = typeof window !== "undefined" && panelVariant() === "v2";

/** Panel de la derecha: el actual (igual a Flex) o el prototipo de `/panel-v2`. */
function TaskPanel({ task }: { task?: TaskView }) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <VariantSwitch />
      <div className="min-h-0 flex-1">{isV2 ? <PanelV2 task={task} /> : <TaskManagerPanel task={task} />}</div>
    </div>
  );
}

function SkillsView() {
  return (
    <div className="h-full overflow-auto">
      <SkillManager />
    </div>
  );
}

export const callCentreModule: AppModule = {
  name: "callcentre",
  register({ slots }) {
    slots.add(SLOTS.NoTasksCanvas, SkillManager, { key: "callcentre.skills" });
    // Panel de la derecha (TaskManagerContainer), en el lugar del CRM de Flex.
    slots.add(SLOTS.CustomerPanel, TaskPanel, { key: "callcentre.task-manager" });
  },
  background: [HeartbeatRunner],
  // En la propuesta, "Canales y Tareas" y "Herramientas" salen del panel de la tarea.
  views: isV2
    ? [
        { id: "skills", label: "Canales", icon: Radio, component: SkillsView },
        { id: "tools", label: "Herramientas", icon: Wrench, component: ToolsView },
      ]
    : [],
};
