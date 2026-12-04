import { describe, expect, it } from "vitest";
import { onActivityUpdated, startClock } from "./activityClock";

const T = Date.parse("2026-12-04T20:15:14.000Z");

describe("startClock", () => {
  it("arranca con dateStatusChanged (el dato de la API)", () => {
    expect(startClock("WA_NR", new Date(T), new Date(T - 600_000))).toEqual({ activitySid: "WA_NR", changedAt: T });
  });

  it("si no hay dateStatusChanged usa dateActivityChanged", () => {
    expect(startClock("WA_NR", null, new Date(T)).changedAt).toBe(T);
  });
});

describe("onActivityUpdated", () => {
  const clock = { activitySid: "WA_READY", changedAt: T - 427_000 };

  it("un cambio de actividad reinicia el contador aunque el SDK traiga la hora vieja", () => {
    // Caso real: el SDK seguía con la hora de hace 7 minutos.
    const next = onActivityUpdated(clock, "WA_NR", new Date(T - 427_000), T + 1_000);
    expect(next).toEqual({ activitySid: "WA_NR", changedAt: T + 1_000 });
  });

  it("si el SDK trae una hora de cambio reciente, usa esa", () => {
    expect(onActivityUpdated(clock, "WA_NR", new Date(T), T + 800).changedAt).toBe(T);
  });

  it("ignora una hora del SDK demasiado lejana a la del navegador", () => {
    expect(onActivityUpdated(clock, "WA_NR", new Date(T + 3_600_000), T).changedAt).toBe(T);
  });

  it("si la actividad no cambió (otro atributo), no toca el contador", () => {
    expect(onActivityUpdated(clock, "WA_READY", new Date(T), T + 5_000)).toBe(clock);
  });
});
