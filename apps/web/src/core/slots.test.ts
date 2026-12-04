import { SLOTS } from "@flex-clone/shared";
import { describe, expect, it, vi } from "vitest";
import { SlotRegistry } from "./slots";

const A = () => null;
const B = () => null;

describe("SlotRegistry", () => {
  it("ordena por sortOrder", () => {
    const slots = new SlotRegistry();
    slots.add(SLOTS.MainHeader, B, { key: "b", sortOrder: 2 });
    slots.add(SLOTS.MainHeader, A, { key: "a", sortOrder: 1 });
    expect(slots.get(SLOTS.MainHeader).map((e) => e.key)).toEqual(["a", "b"]);
  });

  it("filtra con if según las props de la zona", () => {
    const slots = new SlotRegistry();
    slots.add(SLOTS.NoTasksCanvas, A, { key: "a", if: (p) => p.role === "agent" });
    expect(slots.visible(SLOTS.NoTasksCanvas, { role: "agent" })).toHaveLength(1);
    expect(slots.visible(SLOTS.NoTasksCanvas, { role: "otro" })).toHaveLength(0);
  });

  it("no permite keys repetidas en la misma zona", () => {
    const slots = new SlotRegistry();
    slots.add(SLOTS.MainHeader, A, { key: "a" });
    expect(() => slots.add(SLOTS.MainHeader, B, { key: "a" })).toThrow(/ya tiene/);
  });

  it("avisa a los suscriptores y permite quitar el componente", () => {
    const slots = new SlotRegistry();
    const listener = vi.fn();
    slots.subscribe(listener);

    const remove = slots.add(SLOTS.MainHeader, A, { key: "a" });
    remove();

    expect(listener).toHaveBeenCalledTimes(2);
    expect(slots.get(SLOTS.MainHeader)).toHaveLength(0);
  });

  it("devuelve la misma referencia mientras la zona no cambie", () => {
    const slots = new SlotRegistry();
    expect(slots.get(SLOTS.MainHeader)).toBe(slots.get(SLOTS.MainHeader));
    slots.add(SLOTS.MainHeader, A, { key: "a" });
    expect(slots.get(SLOTS.MainHeader)).toBe(slots.get(SLOTS.MainHeader));
  });
});
