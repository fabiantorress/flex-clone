import type { HeartbeatRequest } from "@flex-clone/shared";

/**
 * Latido de conexión del agente, portado de `callcentrever2`
 * (`components/VoiceQuality/heartbeat.js`). El agente avisa periódicamente
 * "estoy, y mi conexión está así"; Teams lo marca inalcanzable cuando los
 * avisos dejan de llegar. Esta versión es la de reposo: la parte durante una
 * llamada (calidad de voz, cada 10 s) llega en M2.
 */
export const HEARTBEAT_IDLE_MS = 60_000;
/** Un cambio de disponibilidad no dispara otro latido si hubo uno hace menos de esto. */
export const HEARTBEAT_EVENT_DEBOUNCE_MS = 5_000;

export interface HeartbeatOptions {
  send(body: HeartbeatRequest): Promise<void>;
  /** Solo se late si el agente puede recibir tareas: si no, nadie necesita su conexión. */
  isAvailable(): boolean;
  appVersion: string;
  intervalMs?: number;
  isOnline?: () => boolean;
  isHidden?: () => boolean;
  now?: () => number;
}

export interface Heartbeat {
  /** Avisar que algo cambió (por ejemplo, la actividad) para latir enseguida. */
  nudge(): void;
  stop(): void;
}

export function startHeartbeat(options: HeartbeatOptions): Heartbeat {
  const intervalMs = options.intervalMs ?? HEARTBEAT_IDLE_MS;
  const isOnline = options.isOnline ?? (() => navigator.onLine);
  const isHidden = options.isHidden ?? (() => document.visibilityState === "hidden");
  const now = options.now ?? Date.now;

  let stopped = false;
  let inFlight = false;
  let lastBeatAt = Number.NEGATIVE_INFINITY;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function beat() {
    // De a uno: el servidor pone lastSeen al recibir, y dos latidos cruzados
    // podrían escribir un estado viejo sobre uno nuevo.
    if (stopped || inFlight || !options.isAvailable()) return;
    inFlight = true;
    lastBeatAt = now();
    try {
      await options.send({
        // Un navegador que sabe que no tiene red informa el peor nivel.
        level: isOnline() ? "good" : "bad",
        inCall: false,
        visibility: isHidden() ? "hidden" : "visible",
        beatIntervalMs: intervalMs,
        appVersion: options.appVersion,
      });
    } catch (error) {
      // Que el latido falle es justamente la señal; no hay nada más que hacer.
      console.warn("Heartbeat falló", error);
    } finally {
      inFlight = false;
    }
  }

  function schedule() {
    if (stopped) return;
    timer = setTimeout(async () => {
      await beat();
      schedule();
    }, intervalMs);
  }

  void beat();
  schedule();

  return {
    nudge() {
      if (now() - lastBeatAt >= HEARTBEAT_EVENT_DEBOUNCE_MS) void beat();
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
