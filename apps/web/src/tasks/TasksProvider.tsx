import type {
  ActionName,
  ActionPayloads,
  ConferenceSyncResponse,
  EndChatResponse,
  HoldResponse,
  JoinChatResponse,
} from "@flex-clone/shared";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { BffError } from "../bff/client";
import { useActions } from "../core/extensions";
import { useSession } from "../session/SessionProvider";
import type { TaskView } from "../session/workerConnection";
import { startRinging } from "./alert";
import { acceptModeFor, taskTitle } from "./channels";

export interface TasksContextValue {
  tasks: TaskView[];
  selected: TaskView | null;
  /** Tareas de voz con el cliente en espera. */
  onHold: Record<string, boolean>;
  /** Acciones en curso, por reserva o tarea, para deshabilitar botones. */
  busy: Record<string, boolean>;
  error: string | null;
  clearError(): void;
  /** Invoca una acción del bus mostrando el error si falla. */
  run<K extends ActionName>(name: K, payload: ActionPayloads[K], busyKey?: string): Promise<void>;
}

const TasksContext = createContext<TasksContextValue | null>(null);

const CONFERENCE_SYNC_ATTEMPTS = 6;
const CONFERENCE_SYNC_DELAY_MS = 1000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Tareas del agente: registra en el bus las acciones sobre tareas y llamadas
 * (con los nombres de Flex), lleva la tarea seleccionada y el estado de espera,
 * y avisa con sonido cuando hay una tarea ofrecida.
 */
export function TasksProvider({ children }: { children: ReactNode }) {
  const { worker, connection, phone, bff } = useSession();
  const actions = useActions();
  const tasks = useMemo(() => worker?.tasks ?? [], [worker]);

  const [selectedSid, setSelectedSid] = useState<string | null>(null);
  const [onHold, setOnHold] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const findByReservation = (reservationSid: string) =>
    tasksRef.current.find((t) => t.reservationSid === reservationSid);

  // --- Acciones del bus ---------------------------------------------------
  useEffect(() => {
    const requireTask = (reservationSid: string) => {
      const task = findByReservation(reservationSid);
      if (!task) throw new Error("La tarea ya no está disponible.");
      return task;
    };

    const offs = [
      actions.register("SelectTask", ({ taskSid }) => setSelectedSid(taskSid)),

      actions.register("AcceptTask", async ({ reservationSid }) => {
        const task = requireTask(reservationSid);
        const mode = acceptModeFor(task.channel, task.attributes);
        if (mode.kind === "unsupported") throw new Error(mode.reason);
        if (mode.kind === "voice") {
          phone.expectCall(task.taskSid);
          try {
            // Mismo comportamiento que Flex: si el agente cuelga, termina la
            // conferencia; si el cliente cuelga, también, y la tarea pasa a cierre.
            await connection.conferenceReservation(reservationSid, {
              endConferenceOnExit: true,
              endConferenceOnCustomerExit: true,
              beep: false,
            });
          } catch (e) {
            phone.cancelExpectation(task.taskSid);
            throw e;
          }
        } else if (mode.kind === "chat") {
          await connection.acceptReservation(reservationSid);
          setSelectedSid(task.taskSid);
          // Entrar a la conversación como participante, como hace Flex.
          await bff.post<JoinChatResponse>(`/api/tasks/${task.taskSid}/join`);
        } else {
          await connection.acceptReservation(reservationSid);
        }
        setSelectedSid(task.taskSid);
      }),

      actions.register("RejectTask", ({ reservationSid }) =>
        connection.rejectReservation(reservationSid),
      ),

      actions.register("WrapupTask", async ({ reservationSid }) => {
        const task = requireTask(reservationSid);
        const mode = acceptModeFor(task.channel, task.attributes);
        if (mode.kind === "voice") {
          // Colgar termina la conferencia y TaskRouter pasa la tarea a cierre solo.
          phone.hangup(task.taskSid);
        } else if (mode.kind === "chat") {
          // Tarea a cierre y conversación cerrada, en ese orden (lo hace el BFF).
          const result = await bff.post<EndChatResponse>(`/api/tasks/${task.taskSid}/end-chat`);
          if (!result.conversationClosed) {
            throw new Error("La tarea pasó a cierre, pero la conversación no se pudo cerrar.");
          }
        } else {
          await connection.wrapReservation(reservationSid);
        }
      }),

      actions.register("CompleteTask", ({ reservationSid }) =>
        connection.completeReservation(reservationSid),
      ),

      actions.register("HoldCall", async ({ taskSid }) => {
        await bff.post<HoldResponse>(`/api/tasks/${taskSid}/hold`, { hold: true });
        setOnHold((h) => ({ ...h, [taskSid]: true }));
      }),
      actions.register("UnholdCall", async ({ taskSid }) => {
        await bff.post<HoldResponse>(`/api/tasks/${taskSid}/hold`, { hold: false });
        setOnHold((h) => ({ ...h, [taskSid]: false }));
      }),
      actions.register("ToggleMute", ({ taskSid }) => {
        const call = phone.snapshot().calls[taskSid];
        if (call) phone.setMuted(taskSid, !call.muted);
      }),
      actions.register("HangupCall", ({ taskSid }) => phone.hangup(taskSid)),
      actions.register("SendDTMF", ({ taskSid, digits }) => phone.sendDigits(taskSid, digits)),
    ];
    return () => offs.forEach((off) => off());
  }, [actions, connection, phone, bff]);

  // --- Anotar la conferencia en la tarea cuando la llamada conecta ----------
  useEffect(
    () =>
      phone.onCallOpen(async ({ taskSid, callSid }) => {
        for (let attempt = 1; attempt <= CONFERENCE_SYNC_ATTEMPTS; attempt++) {
          try {
            await bff.post<ConferenceSyncResponse>(`/api/tasks/${taskSid}/conference`, {
              workerCallSid: callSid,
            });
            return;
          } catch (e) {
            // La conferencia puede tardar un instante en existir del lado de Twilio.
            const retryable = e instanceof BffError && e.status === 409;
            if (!retryable || attempt === CONFERENCE_SYNC_ATTEMPTS) {
              console.error("No se pudo anotar la conferencia en la tarea", e);
              setError("La llamada está conectada, pero no se pudo registrar la conferencia: la espera puede no funcionar.");
              return;
            }
            await sleep(CONFERENCE_SYNC_DELAY_MS);
          }
        }
      }),
    [phone, bff],
  );

  // --- Selección: si la tarea seleccionada desaparece, elegir otra -----------
  useEffect(() => {
    if (selectedSid && tasks.some((t) => t.taskSid === selectedSid)) return;
    const next = tasks.find((t) => t.status !== "pending") ?? null;
    setSelectedSid(next?.taskSid ?? null);
  }, [tasks, selectedSid]);

  // --- Aviso de tarea ofrecida ---------------------------------------------
  const offered = tasks.filter((t) => t.status === "pending");
  const offeredKey = offered.map((t) => t.reservationSid).join(",");
  const notified = useRef(new Set<string>());
  useEffect(() => {
    if (!offeredKey) return;
    for (const task of offered) {
      if (notified.current.has(task.reservationSid)) continue;
      notified.current.add(task.reservationSid);
      if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) {
        new Notification("Nueva tarea", { body: taskTitle(task), tag: task.reservationSid });
      }
    }
    return startRinging();
    // offered se deriva de offeredKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offeredKey]);

  useEffect(() => {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      void Notification.requestPermission().catch(() => {});
    }
  }, []);

  const run = useCallback(
    async <K extends ActionName>(name: K, payload: ActionPayloads[K], busyKey?: string) => {
      setError(null);
      if (busyKey) setBusy((b) => ({ ...b, [busyKey]: true }));
      try {
        await actions.invoke(name, payload);
      } catch (e) {
        setError((e as Error).message || "No se pudo completar la acción.");
      } finally {
        if (busyKey) setBusy((b) => ({ ...b, [busyKey]: false }));
      }
    },
    [actions],
  );

  const value: TasksContextValue = {
    tasks,
    selected: tasks.find((t) => t.taskSid === selectedSid) ?? null,
    onHold,
    busy,
    error,
    clearError: () => setError(null),
    run,
  };
  return <TasksContext.Provider value={value}>{children}</TasksContext.Provider>;
}

export function useTasks(): TasksContextValue {
  const value = useContext(TasksContext);
  if (!value) throw new Error("useTasks fuera de TasksProvider");
  return value;
}
