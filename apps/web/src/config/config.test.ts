import { describe, expect, it } from "vitest";
import { loadConfig } from "./config";
import example from "../../public/config.example.json";

const respond = (body: unknown, status = 200) =>
  (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe("loadConfig", () => {
  it("acepta el config de ejemplo", async () => {
    const config = await loadConfig(respond(example));
    expect(config.instanceId).toBe("acuba-dev");
    expect(config.branding.showDevBadge).toBe(true);
  });

  it("rechaza un config incompleto indicando qué revisar", async () => {
    await expect(loadConfig(respond({ ...example, tenant: undefined }))).rejects.toThrow(/tenant/);
  });

  it("informa si el archivo no existe", async () => {
    await expect(loadConfig(respond({}, 404))).rejects.toThrow(/HTTP 404/);
  });
});
