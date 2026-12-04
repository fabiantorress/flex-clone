import { describe, expect, it } from "vitest";
import { buildHeartbeatData } from "./heartbeat";

const worker = { sid: "WK1", identity: "juan_40acuba_2Ecom" };
const now = new Date("2026-12-04T12:00:00.000Z");

describe("buildHeartbeatData", () => {
  it("toma la identidad de la sesión y la hora del servidor", () => {
    const data = buildHeartbeatData({ level: "good", beatIntervalMs: 60_000 }, worker, now);
    expect(data).toMatchObject({
      workerSid: "WK1",
      workerName: "juan_40acuba_2Ecom",
      level: "good",
      inCall: false,
      visibility: "visible",
      lastSeen: "2026-12-04T12:00:00.000Z",
      beatIntervalMs: 60_000,
      mos: null,
      taskSid: null,
      warnings: [],
      network: null,
    });
  });

  it("acota los valores que vienen del navegador", () => {
    const data = buildHeartbeatData(
      {
        level: "rarisimo" as never,
        beatIntervalMs: 1,
        warnings: Array.from({ length: 20 }, () => "w".repeat(500)),
        taskSid: "x".repeat(100),
        network: { blob: "y".repeat(5000) },
        visibility: "hidden",
        mos: 4.2,
        appVersion: "1.0.0",
      },
      worker,
      now,
    );
    expect(data.level).toBe("good");
    expect(data.beatIntervalMs).toBe(5_000);
    expect(data.warnings).toHaveLength(10);
    expect((data.warnings as string[])[0]).toHaveLength(200);
    expect(data.taskSid).toHaveLength(64);
    expect(data.network).toBeNull();
    expect(data.visibility).toBe("hidden");
    expect(data.mos).toBe(4.2);
    expect(data.pluginVersion).toBe("1.0.0");
  });
});
