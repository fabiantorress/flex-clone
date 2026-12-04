import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startHeartbeat, type HeartbeatOptions } from "./heartbeat";

describe("startHeartbeat", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function setup(overrides: Partial<HeartbeatOptions> = {}) {
    let available = true;
    const send = vi.fn(async () => {});
    const heartbeat = startHeartbeat({
      send,
      isAvailable: () => available,
      appVersion: "0.1.0",
      intervalMs: 60_000,
      isOnline: () => true,
      isHidden: () => false,
      now: () => Date.now(),
      ...overrides,
    });
    return {
      send,
      heartbeat,
      setAvailable: (value: boolean) => {
        available = value;
      },
    };
  }

  it("late al arrancar y luego cada intervalo mientras está disponible", async () => {
    const { send, heartbeat } = setup();
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({
      level: "good",
      inCall: false,
      visibility: "visible",
      beatIntervalMs: 60_000,
      appVersion: "0.1.0",
    });

    await vi.advanceTimersByTimeAsync(120_000);
    expect(send).toHaveBeenCalledTimes(3);
    heartbeat.stop();
  });

  it("no late si el agente no está disponible", async () => {
    const { send, setAvailable, heartbeat } = setup();
    setAvailable(false);
    await vi.advanceTimersByTimeAsync(0);
    send.mockClear();

    await vi.advanceTimersByTimeAsync(180_000);
    expect(send).not.toHaveBeenCalled();
    heartbeat.stop();
  });

  it("informa nivel bad si el navegador no tiene red", async () => {
    const { send, heartbeat } = setup({ isOnline: () => false });
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ level: "bad" }));
    heartbeat.stop();
  });

  it("nudge late enseguida, salvo que haya latido hace menos de 5 s", async () => {
    const { send, setAvailable, heartbeat } = setup();
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledTimes(1);

    heartbeat.nudge();
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledTimes(1);

    setAvailable(true);
    await vi.advanceTimersByTimeAsync(6_000);
    heartbeat.nudge();
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledTimes(2);
    heartbeat.stop();
  });

  it("un error al enviar no frena el loop", async () => {
    const send = vi.fn(async () => {
      throw new Error("sin red");
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { heartbeat } = setup({ send });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(send).toHaveBeenCalledTimes(2);
    heartbeat.stop();
  });

  it("stop detiene el loop", async () => {
    const { send, heartbeat } = setup();
    await vi.advanceTimersByTimeAsync(0);
    heartbeat.stop();
    await vi.advanceTimersByTimeAsync(300_000);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
