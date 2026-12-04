/**
 * Desde cuándo está el agente en su actividad actual, para el contador de la
 * píldora ("Ready | 7:23").
 *
 * El SDK de TaskRouter no actualiza `dateActivityChanged` cuando llega el evento
 * de cambio de actividad (queda el valor de cuando cargó la página), así que el
 * reloj lo llevamos nosotros: arranca con `dateStatusChanged` del worker (el
 * mismo dato que la API REST) y se reinicia en cada cambio de actividad, venga
 * del clon, de Flex o de un supervisor.
 */
export interface ActivityClock {
  activitySid: string | null;
  changedAt: number | null;
}

const toMs = (value: Date | string | number | null | undefined): number | null => {
  if (value === null || value === undefined) return null;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) && ms > 0 ? ms : null;
};

/** Margen para aceptar la hora que trae el SDK en vez de la del navegador. */
const MAX_SDK_SKEW_MS = 60_000;

export function startClock(
  activitySid: string | null,
  dateStatusChanged: Date | string | number | null | undefined,
  dateActivityChanged: Date | string | number | null | undefined,
): ActivityClock {
  return { activitySid, changedAt: toMs(dateStatusChanged) ?? toMs(dateActivityChanged) };
}

export function onActivityUpdated(
  clock: ActivityClock,
  activitySid: string | null,
  dateStatusChanged: Date | string | number | null | undefined,
  now: number,
): ActivityClock {
  if (activitySid === clock.activitySid) return clock;
  // Si el SDK trae una hora de cambio reciente, se usa (es la del servidor);
  // si no, la del navegador al recibir el evento.
  const fromSdk = toMs(dateStatusChanged);
  const changedAt =
    fromSdk !== null && fromSdk > (clock.changedAt ?? 0) && Math.abs(now - fromSdk) <= MAX_SDK_SKEW_MS
      ? fromSdk
      : now;
  return { activitySid, changedAt };
}
