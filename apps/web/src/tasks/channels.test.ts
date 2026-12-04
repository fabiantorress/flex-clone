import { describe, expect, it } from "vitest";
import { acceptModeFor, channelLabel, formatElapsed, taskTitle } from "./channels";

describe("acceptModeFor", () => {
  it("la voz se acepta con conferencia", () => {
    expect(acceptModeFor("voice")).toEqual({ kind: "voice" });
  });

  it("las tareas pasivas y default se aceptan de forma genérica", () => {
    for (const channel of ["tarea_pasiva", "tarea_pasiva_in_progress", "default"]) {
      expect(acceptModeFor(channel)).toEqual({ kind: "generic" });
    }
  });

  it("los chats con conversación se aceptan como chat", () => {
    expect(acceptModeFor("chat", { conversationSid: `CH${"a".repeat(32)}` })).toEqual({ kind: "chat" });
  });

  it("un chat sin conversación no se puede aceptar", () => {
    expect(acceptModeFor("chat", {}).kind).toBe("unsupported");
  });

  it("un canal desconocido no se acepta", () => {
    expect(acceptModeFor("raro").kind).toBe("unsupported");
  });
});

describe("taskTitle", () => {
  it("usa name, luego quién llama, y si no el canal", () => {
    expect(taskTitle({ attributes: { name: "IVR Callback | +1" }, channel: "voice", taskSid: "WT1" })).toBe(
      "IVR Callback | +1",
    );
    expect(taskTitle({ attributes: { from: "+5355" }, channel: "voice", taskSid: "WT1" })).toBe("+5355");
    expect(taskTitle({ attributes: {}, channel: "tarea_pasiva", taskSid: "WTabcdef123456" })).toBe(
      "Tarea pasiva 123456",
    );
  });
});

describe("formatElapsed", () => {
  it("formatea minutos y horas", () => {
    expect(formatElapsed(65_000)).toBe("1:05");
    expect(formatElapsed(3_725_000)).toBe("1:02:05");
    expect(formatElapsed(-5)).toBe("0:00");
  });
});

it("channelLabel traduce los canales conocidos", () => {
  expect(channelLabel("voice")).toBe("Llamada");
  expect(channelLabel("otro")).toBe("otro");
});
