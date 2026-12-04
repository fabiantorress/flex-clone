import type { HeartbeatRequest } from "@flex-clone/shared";

/**
 * Portado de `serverlesscallcentrever2/functions/voice-quality/heartbeat.js`.
 * Escribe el mismo dato, con la misma clave (worker SID), en la misma Sync map
 * `flex_agent_connection`, para que la columna "Connection" de Teams en Flex
 * siga funcionando durante la convivencia (ADR 0008).
 */
export const CONNECTION_MAP_NAME = "flex_agent_connection";
/** Solo para limpiar workers que se fueron; la vigencia se calcula con lastSeen. */
export const CONNECTION_ITEM_TTL_SECONDS = 12 * 60 * 60;

const VALID_LEVELS = new Set(["good", "degraded", "bad"]);
const MAX_WARNINGS = 10;
const MIN_BEAT_INTERVAL_MS = 5_000;
const MAX_BEAT_INTERVAL_MS = 300_000;
const MAX_WARNING_CHARS = 200;
const MAX_FIELD_CHARS = 64;
const MAX_NETWORK_BYTES = 2048;

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : fallback;
}

function clampString(value: unknown, max: number): string | null {
  if (value === null || value === undefined || value === "" || typeof value === "object") {
    return null;
  }
  return String(value).slice(0, max);
}

function clampNetwork(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value !== "object") return clampString(value, MAX_FIELD_CHARS);
  try {
    return new TextEncoder().encode(JSON.stringify(value)).length > MAX_NETWORK_BYTES
      ? null
      : value;
  } catch {
    return null;
  }
}

/**
 * Dato a guardar para un latido. La identidad sale de la sesión validada, nunca
 * del body, y `lastSeen` lo pone el servidor.
 */
export function buildHeartbeatData(
  input: HeartbeatRequest,
  worker: { sid: string; identity: string },
  now: Date,
): Record<string, unknown> {
  const mos = Number(input.mos);
  return {
    workerSid: worker.sid,
    workerName: worker.identity,
    level: VALID_LEVELS.has(input.level as string) ? input.level : "good",
    inCall: Boolean(input.inCall),
    taskSid: clampString(input.taskSid, MAX_FIELD_CHARS),
    mos: input.mos !== null && input.mos !== undefined && Number.isFinite(mos) ? mos : null,
    warnings: Array.isArray(input.warnings)
      ? input.warnings.slice(0, MAX_WARNINGS).map((w) => String(w).slice(0, MAX_WARNING_CHARS))
      : [],
    network: clampNetwork(input.network),
    visibility: input.visibility === "hidden" ? "hidden" : "visible",
    lastSeen: now.toISOString(),
    beatIntervalMs: clampNumber(
      input.beatIntervalMs,
      MIN_BEAT_INTERVAL_MS,
      MAX_BEAT_INTERVAL_MS,
      60_000,
    ),
    // El plugin manda `pluginVersion`; el clon manda la versión de la app en el mismo campo.
    pluginVersion: clampString(input.appVersion, MAX_FIELD_CHARS),
  };
}
