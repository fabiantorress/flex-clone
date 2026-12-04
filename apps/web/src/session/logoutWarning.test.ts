import { describe, expect, it } from "vitest";
import { logoutWarning } from "./SessionProvider";

describe("logoutWarning", () => {
  it("sin tareas no avisa", () => {
    expect(logoutWarning(0, 0)).toBeNull();
  });

  it("avisa de las ofrecidas y que vuelven a la cola", () => {
    expect(logoutWarning(0, 1)).toBe(
      "Tienes 1 tarea ofrecida. Las ofrecidas se rechazan y vuelven a la cola. ¿Cerrar sesión de todos modos?",
    );
  });

  it("combina abiertas y ofrecidas", () => {
    expect(logoutWarning(2, 1)).toMatch(/^Tienes 2 tareas abiertas y 1 tarea ofrecida\./);
  });
});
