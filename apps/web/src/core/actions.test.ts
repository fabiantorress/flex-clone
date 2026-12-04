import { describe, expect, it, vi } from "vitest";
import { ActionBus } from "./actions";

interface Payloads {
  Greet: { name: string };
  Other: { n: number };
}

const newBus = () => new ActionBus<Payloads>();

describe("ActionBus", () => {
  it("ejecuta la implementación registrada", async () => {
    const bus = newBus();
    const impl = vi.fn();
    bus.register("Greet", impl);

    expect(await bus.invoke("Greet", { name: "Ana" })).toBe(true);
    expect(impl).toHaveBeenCalledWith({ name: "Ana" });
  });

  it("falla si la acción no está registrada", async () => {
    await expect(newBus().invoke("Greet", { name: "x" })).rejects.toThrow(/no está registrada/);
  });

  it("no permite dos implementaciones", () => {
    const bus = newBus();
    bus.register("Greet", () => {});
    expect(() => bus.register("Greet", () => {})).toThrow(/ya tiene/);
  });

  it("un before puede modificar el payload antes de la implementación", async () => {
    const bus = newBus();
    const impl = vi.fn();
    bus.register("Greet", impl);
    bus.addListener("before", "Greet", (payload) => {
      payload.name = payload.name.toUpperCase();
    });

    await bus.invoke("Greet", { name: "ana" });
    expect(impl).toHaveBeenCalledWith({ name: "ANA" });
  });

  it("un before puede cancelar: no corre la implementación ni los after", async () => {
    const bus = newBus();
    const impl = vi.fn();
    const after = vi.fn();
    bus.register("Greet", impl);
    bus.addListener("before", "Greet", (_payload, abort) => abort());
    bus.addListener("after", "Greet", after);

    expect(await bus.invoke("Greet", { name: "x" })).toBe(false);
    expect(impl).not.toHaveBeenCalled();
    expect(after).not.toHaveBeenCalled();
  });

  it("los after corren después de la implementación, en orden", async () => {
    const bus = newBus();
    const calls: string[] = [];
    bus.register("Greet", async () => {
      calls.push("impl");
    });
    bus.addListener("after", "Greet", () => {
      calls.push("after1");
    });
    bus.addListener("after", "Greet", () => {
      calls.push("after2");
    });

    await bus.invoke("Greet", { name: "x" });
    expect(calls).toEqual(["impl", "after1", "after2"]);
  });

  it("si la implementación falla, el error se propaga y los after no corren", async () => {
    const bus = newBus();
    const after = vi.fn();
    bus.register("Greet", () => {
      throw new Error("boom");
    });
    bus.addListener("after", "Greet", after);

    await expect(bus.invoke("Greet", { name: "x" })).rejects.toThrow("boom");
    expect(after).not.toHaveBeenCalled();
  });

  it("un reemplazo puede delegar en la implementación original", async () => {
    const bus = newBus();
    const calls: string[] = [];
    bus.register("Greet", ({ name }) => {
      calls.push(`original:${name}`);
    });
    bus.replace("Greet", async (payload, original) => {
      calls.push("antes");
      await original({ name: `${payload.name}!` });
    });

    await bus.invoke("Greet", { name: "x" });
    expect(calls).toEqual(["antes", "original:x!"]);
  });

  it("el último reemplazo envuelve a los anteriores", async () => {
    const bus = newBus();
    const calls: string[] = [];
    bus.register("Greet", () => {
      calls.push("base");
    });
    bus.replace("Greet", async (p, original) => {
      calls.push("r1");
      await original(p);
    });
    bus.replace("Greet", async (p, original) => {
      calls.push("r2");
      await original(p);
    });

    await bus.invoke("Greet", { name: "x" });
    expect(calls).toEqual(["r2", "r1", "base"]);
  });

  it("quitar un listener o una implementación los desactiva", async () => {
    const bus = newBus();
    const before = vi.fn();
    const unregister = bus.register("Greet", () => {});
    const off = bus.addListener("before", "Greet", before);

    off();
    await bus.invoke("Greet", { name: "x" });
    expect(before).not.toHaveBeenCalled();

    unregister();
    expect(bus.isRegistered("Greet")).toBe(false);
  });
});
