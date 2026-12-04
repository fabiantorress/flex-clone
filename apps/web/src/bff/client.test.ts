import { describe, expect, it, vi } from "vitest";
import { BffError, createBffClient } from "./client";

describe("createBffClient", () => {
  it("manda el header de la app, la cookie del mismo dominio y el body JSON", async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ ok: true })));
    const bff = createBffClient({ fetchFn: fetchFn as typeof fetch });

    expect(await bff.put("/api/me/skills", { skills: [] })).toEqual({ ok: true });
    expect(fetchFn).toHaveBeenCalledWith("/api/me/skills", {
      method: "PUT",
      credentials: "same-origin",
      headers: { "x-requested-with": "flex-clone", "Content-Type": "application/json" },
      body: JSON.stringify({ skills: [] }),
    });
  });

  it("traduce los errores del BFF", async () => {
    const fetchFn = async () =>
      new Response(JSON.stringify({ error: "forbidden_skills", message: "No", details: ["x"] }), {
        status: 403,
      });
    const bff = createBffClient({ fetchFn: fetchFn as typeof fetch });

    const error = await bff.get("/api/skills").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BffError);
    expect(error).toMatchObject({ status: 403, code: "forbidden_skills", details: ["x"] });
  });

  it("sin sesión avisa para ir al login", async () => {
    const onUnauthenticated = vi.fn();
    const fetchFn = async () => new Response(JSON.stringify({ error: "unauthenticated" }), { status: 401 });
    const bff = createBffClient({ fetchFn: fetchFn as typeof fetch, onUnauthenticated });

    await expect(bff.post("/api/session")).rejects.toMatchObject({ status: 401 });
    expect(onUnauthenticated).toHaveBeenCalledOnce();
  });

  it("informa la falta de conexión", async () => {
    const fetchFn = async () => {
      throw new TypeError("Failed to fetch");
    };
    const bff = createBffClient({ fetchFn: fetchFn as typeof fetch });
    await expect(bff.get("/api/skills")).rejects.toMatchObject({ code: "network" });
  });
});
