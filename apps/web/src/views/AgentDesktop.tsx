import { SLOTS } from "@flex-clone/shared";
import { ArrowLeft, PanelRight, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "../components/ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "../components/ui/resizable";
import { Slot, useExtensions } from "../core/extensions";
import { useMediaQuery } from "../lib/useMediaQuery";
import { cn } from "../lib/utils";
import type { TaskView } from "../session/workerConnection";
import { TaskCanvas } from "../tasks/TaskCanvas";
import { TaskList } from "../tasks/TaskList";
import { useTasks } from "../tasks/TasksProvider";

/**
 * Vista del agente, con las mismas disposiciones que Flex según el ancho:
 * - ≥ 1280 px: lista | tarea | panel, en tres columnas.
 * - 1024–1279 px: la tarea debajo de la lista (el "responsive" de Flex) | panel.
 * - menos de 1024 px: una columna; la tarea ocupa la pantalla con botón para
 *   volver a la lista y el panel se abre encima.
 * En pantallas grandes las columnas se pueden agrandar o achicar arrastrando
 * el separador; el ancho elegido se recuerda en el navegador.
 */
export function AgentDesktop() {
  const { selected, error, clearError } = useTasks();
  const isXl = useMediaQuery("(min-width: 1280px)");
  const isLg = useMediaQuery("(min-width: 1024px)");

  return (
    <div className="flex h-full flex-col">
      {error && (
        <div role="alert" className="flex items-center gap-3 border-b border-red-900/40 bg-red-950/60 px-4 py-2 text-sm text-red-200">
          <span className="flex-1">{error}</span>
          <Button variant="ghost" size="icon" aria-label="Cerrar aviso" onClick={clearError}>
            <X />
          </Button>
        </div>
      )}
      <div className="min-h-0 flex-1">
        {isXl ? <WideLayout selected={selected} /> : isLg ? <MediumLayout selected={selected} /> : <SmallLayout selected={selected} />}
      </div>
    </div>
  );
}

/** ≥ 1280 px: tres columnas redimensionables (dos si no hay tarea seleccionada). */
function WideLayout({ selected }: { selected: TaskView | null }) {
  return (
    <ResizablePanelGroup direction="horizontal" autoSaveId={selected ? "agent-wide-3" : "agent-wide-2"}>
      <ResizablePanel id="list" order={1} defaultSize={21} minSize={14} maxSize={40} className="flex flex-col">
        <TaskList />
      </ResizablePanel>
      <ResizableHandle />
      {selected && (
        <>
          <ResizablePanel id="task" order={2} defaultSize={28} minSize={20} className="flex flex-col">
            <TaskCanvas key={selected.taskSid} task={selected} />
          </ResizablePanel>
          <ResizableHandle />
        </>
      )}
      <ResizablePanel id="panel" order={3} defaultSize={selected ? 51 : 79} minSize={25}>
        <section className="h-full overflow-auto" aria-label="Panel">
          <RightPanel task={selected} />
        </section>
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}

/** 1024–1279 px: lista arriba y tarea abajo | panel; la columna izquierda se redimensiona. */
function MediumLayout({ selected }: { selected: TaskView | null }) {
  return (
    <ResizablePanelGroup direction="horizontal" autoSaveId="agent-medium">
      <ResizablePanel id="left" order={1} defaultSize={30} minSize={22} maxSize={55} className="flex flex-col">
        <div className={cn("flex min-h-0 flex-col", selected ? "max-h-[45%] shrink-0" : "flex-1")}>
          <TaskList />
        </div>
        {selected && (
          <div className="flex min-h-0 flex-1 flex-col border-t border-border">
            <TaskCanvas key={selected.taskSid} task={selected} />
          </div>
        )}
      </ResizablePanel>
      <ResizableHandle />
      <ResizablePanel id="panel" order={2} defaultSize={70} minSize={30}>
        <section className="h-full overflow-auto" aria-label="Panel">
          <RightPanel task={selected} />
        </section>
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}

/** Menos de 1024 px: una columna; la tarea a pantalla completa y el panel encima. */
function SmallLayout({ selected }: { selected: TaskView | null }) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [showTask, setShowTask] = useState(false);
  useEffect(() => {
    setShowTask(Boolean(selected));
  }, [selected?.taskSid]); // eslint-disable-line react-hooks/exhaustive-deps

  if (selected && panelOpen) {
    return (
      <div className="flex h-full flex-col" role="dialog" aria-label="Panel">
        <div className="flex items-center border-b border-border px-2 py-1">
          <Button variant="ghost" size="sm" onClick={() => setPanelOpen(false)}>
            <ArrowLeft /> Volver a la tarea
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto">
          <RightPanel task={selected} />
        </div>
      </div>
    );
  }

  if (selected && showTask) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-1 border-b border-border px-2 py-1">
          <Button variant="ghost" size="sm" onClick={() => setShowTask(false)}>
            <ArrowLeft /> Tareas
          </Button>
          <div className="flex-1" />
          <Button variant="ghost" size="sm" onClick={() => setPanelOpen(true)}>
            <PanelRight /> Panel
          </Button>
        </div>
        <TaskCanvas key={selected.taskSid} task={selected} />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 flex-col">
        <TaskList />
      </div>
      {!selected && (
        <div className="min-h-0 flex-1 overflow-auto border-t border-border">
          <Slot name={SLOTS.NoTasksCanvas} />
        </div>
      )}
    </div>
  );
}

function RightPanel({ task }: { task: TaskView | null }) {
  const { slots } = useExtensions();
  const panelEntries = useSyncExternalStore(
    (listener) => slots.subscribe(listener),
    () => slots.get(SLOTS.CustomerPanel),
  );

  if (!task) {
    return (
      <Slot
        name={SLOTS.NoTasksCanvas}
        fallback={
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            Cuando llegue una tarea, aparecerá aquí.
          </div>
        }
      />
    );
  }
  if (panelEntries.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
        Aquí va el panel del cliente, que llega con el módulo de callcentrever2.
      </div>
    );
  }
  return <Slot name={SLOTS.CustomerPanel} props={{ task }} />;
}
