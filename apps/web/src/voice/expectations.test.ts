import { describe, expect, it } from "vitest";
import { CallExpectations, EXPECTATION_TTL_MS } from "./expectations";

describe("CallExpectations", () => {
  it("una llamada entrante se asocia a la tarea que se aceptó", () => {
    const calls = new CallExpectations(() => 0);
    calls.expect("WT1");
    expect(calls.claim()).toBe("WT1");
    expect(calls.claim()).toBeNull();
  });

  it("una llamada que nadie esperaba no se asocia a nada", () => {
    expect(new CallExpectations().claim()).toBeNull();
  });

  it("la espera vence", () => {
    let now = 0;
    const calls = new CallExpectations(() => now);
    calls.expect("WT1");
    now = EXPECTATION_TTL_MS + 1;
    expect(calls.claim()).toBeNull();
  });

  it("se puede cancelar si la aceptación falla", () => {
    const calls = new CallExpectations(() => 0);
    calls.expect("WT1");
    calls.cancel("WT1");
    expect(calls.claim()).toBeNull();
  });

  it("se respetan en orden", () => {
    const calls = new CallExpectations(() => 0);
    calls.expect("WT1");
    calls.expect("WT2");
    expect(calls.claim()).toBe("WT1");
    expect(calls.claim()).toBe("WT2");
  });
});
