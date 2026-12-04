import { describe, expect, it } from "vitest";
import { countReservations } from "./workerConnection";

describe("countReservations", () => {
  it("una oferta pendiente no es una tarea abierta", () => {
    expect(countReservations(["pending"])).toEqual({ openTaskCount: 0, offeredTaskCount: 1 });
  });

  it("cuenta como abiertas las aceptadas y las que están en cierre", () => {
    expect(countReservations(["accepted", "wrapping", "pending", "rejected", "timeout"])).toEqual({
      openTaskCount: 2,
      offeredTaskCount: 1,
    });
  });
});
