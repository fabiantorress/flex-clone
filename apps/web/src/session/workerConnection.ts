import type { WorkerAttributes } from "@flex-clone/shared";
import { Worker, type Reservation } from "twilio-taskrouter";
import { onActivityUpdated, startClock, type ActivityClock } from "./activityClock";

export interface ActivityInfo {
  sid: string;
  name: string;
  available: boolean;
}

export interface WorkerSnapshot {
  sid: string;
  activitySid: string;
  activityName: string;
  /** Desde cuándo está en la actividad actual (ms), para el contador de la píldora. */
  activityChangedAt: number | null;
  available: boolean;
  attributes: WorkerAttributes;
  /** Tareas aceptadas o en cierre: las que el agente tiene abiertas. */
  openTaskCount: number;
  /** Tareas que TaskRouter le está ofreciendo y todavía no aceptó (reservas pendientes). */
  offeredTaskCount: number;
  /** Tareas ofrecidas, activas o en cierre, de la más vieja a la más nueva. */
  tasks: TaskView[];
}

/** Una tarea tal como la ve el agente: su reserva y los datos de la tarea. */
export interface TaskView {
  reservationSid: string;
  /** pending = ofrecida, accepted = activa, wrapping = en cierre. */
  status: "pending" | "accepted" | "wrapping";
  taskSid: string;
  channel: string;
  queueName: string;
  priority: number;
  attributes: Record<string, unknown>;
  /** Cuándo se creó la tarea y cuándo se le ofreció al agente (ms). */
  taskCreatedAt: number;
  reservedAt: number;
}

const VISIBLE_STATUSES = new Set(["pending", "accepted", "wrapping"]);

function toTaskView(reservation: Reservation): TaskView | null {
  if (!VISIBLE_STATUSES.has(reservation.status)) return null;
  const task = reservation.task;
  return {
    reservationSid: reservation.sid,
    status: reservation.status as TaskView["status"],
    taskSid: task.sid,
    channel: task.taskChannelUniqueName,
    queueName: task.queueName,
    priority: task.priority,
    attributes: { ...(task.attributes as Record<string, unknown>) },
    taskCreatedAt: new Date(task.dateCreated).getTime(),
    reservedAt: new Date(reservation.dateCreated).getTime(),
  };
}

type ReservationStatus = Reservation["status"];

/** Cuenta las reservas por estado: abiertas (aceptadas o en cierre) y ofrecidas (pendientes). */
export function countReservations(statuses: Iterable<ReservationStatus>): {
  openTaskCount: number;
  offeredTaskCount: number;
} {
  let openTaskCount = 0;
  let offeredTaskCount = 0;
  for (const status of statuses) {
    if (status === "accepted" || status === "wrapping") openTaskCount++;
    else if (status === "pending") offeredTaskCount++;
  }
  return { openTaskCount, offeredTaskCount };
}

const RESERVATION_EVENTS = [
  "accepted",
  "rejected",
  "timeout",
  "canceled",
  "rescinded",
  "wrapup",
  "completed",
] as const;

type Events = {
  change: (snapshot: WorkerSnapshot) => void;
  tokenExpired: () => void;
  error: (error: Error) => void;
};

/**
 * Adaptador sobre el SDK de TaskRouter para el resto de la app: expone una foto
 * del worker que cambia con cada evento, y oculta los tipos del SDK.
 */
export interface ConferenceAcceptOptions {
  endConferenceOnExit?: boolean;
  endConferenceOnCustomerExit?: boolean;
  beep?: boolean;
}

export interface WorkerConnection {
  snapshot(): WorkerSnapshot | null;
  /** Aceptar una reserva de un canal sin manejo especial (tareas pasivas, default…). */
  acceptReservation(reservationSid: string): Promise<void>;
  /** Aceptar una reserva de voz: TaskRouter arma la conferencia y llama a `client:<identity>`. */
  conferenceReservation(reservationSid: string, options: ConferenceAcceptOptions): Promise<void>;
  rejectReservation(reservationSid: string): Promise<void>;
  wrapReservation(reservationSid: string): Promise<void>;
  completeReservation(reservationSid: string): Promise<void>;
  activities(): ActivityInfo[];
  setActivity(activitySid: string): Promise<void>;
  updateToken(token: string): void;
  on<E extends keyof Events>(event: E, listener: Events[E]): () => void;
  disconnect(): void;
}

export function connectWorker(token: string): WorkerConnection {
  const worker = new Worker(token, { closeExistingSessions: false });
  let ready = false;
  const listeners: { [E in keyof Events]: Set<Events[E]> } = {
    change: new Set(),
    tokenExpired: new Set(),
    error: new Set(),
  };

  const snapshot = (): WorkerSnapshot | null =>
    ready
      ? {
          sid: worker.sid,
          activitySid: worker.activity?.sid ?? worker.activitySid,
          activityName: worker.activity?.name ?? "",
          activityChangedAt: clock.changedAt,
          available: worker.available,
          attributes: { ...(worker.attributes as WorkerAttributes) },
          ...countReservations([...(worker.reservations?.values() ?? [])].map((r) => r.status)),
          tasks: [...(worker.reservations?.values() ?? [])]
            .map(toTaskView)
            .filter((t): t is TaskView => t !== null)
            .sort((a, b) => a.reservedAt - b.reservedAt),
        }
      : null;

  const emitChange = () => {
    const current = snapshot();
    if (current) for (const listener of listeners.change) listener(current);
  };

  let clock: ActivityClock = { activitySid: null, changedAt: null };

  worker.on("ready", () => {
    clock = startClock(worker.activity?.sid ?? null, worker.dateStatusChanged, worker.dateActivityChanged);
    ready = true;
    emitChange();
  });
  worker.on("activityUpdated", () => {
    clock = onActivityUpdated(clock, worker.activity?.sid ?? null, worker.dateStatusChanged, Date.now());
    emitChange();
  });
  worker.on("attributesUpdated", emitChange);
  // Cada cambio de una reserva (aceptada, rechazada, expirada…) cambia la foto.
  const watchReservation = (reservation: Reservation) => {
    for (const event of RESERVATION_EVENTS) reservation.on(event, emitChange);
    // Cambios de la tarea (atributos, cierre, cancelación).
    reservation.task.on("updated", emitChange);
    reservation.task.on("wrapup", emitChange);
    reservation.task.on("canceled", emitChange);
  };
  worker.on("ready", () => {
    for (const reservation of worker.reservations.values()) watchReservation(reservation);
  });
  worker.on("reservationCreated", (reservation) => {
    watchReservation(reservation);
    emitChange();
  });
  worker.on("tokenExpired", () => {
    for (const listener of listeners.tokenExpired) listener();
  });
  worker.on("error", (error) => {
    for (const listener of listeners.error) listener(error);
  });

  const reservation = (sid: string): Reservation => {
    const found = worker.reservations.get(sid);
    if (!found) throw new Error("La tarea ya no está disponible.");
    return found;
  };

  return {
    snapshot,
    async acceptReservation(sid) {
      await reservation(sid).accept();
      emitChange();
    },
    async conferenceReservation(sid, options) {
      await reservation(sid).conference(options);
      emitChange();
    },
    async rejectReservation(sid) {
      await reservation(sid).reject();
      emitChange();
    },
    async wrapReservation(sid) {
      await reservation(sid).wrap();
      emitChange();
    },
    async completeReservation(sid) {
      await reservation(sid).complete();
      emitChange();
    },
    activities: () =>
      [...worker.activities.values()].map((a) => ({
        sid: a.sid,
        name: a.name,
        available: a.available,
      })),
    async setActivity(activitySid) {
      const activity = worker.activities.get(activitySid);
      if (!activity) throw new Error(`La actividad ${activitySid} no existe en el workspace`);
      await activity.setAsCurrent();
    },
    updateToken: (newToken) => worker.updateToken(newToken),
    on(event, listener) {
      const set = listeners[event] as Set<typeof listener>;
      set.add(listener);
      return () => set.delete(listener);
    },
    disconnect: () => worker.disconnect(),
  };
}
