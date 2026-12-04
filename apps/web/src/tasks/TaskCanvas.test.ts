import { describe, expect, it } from "vitest";
import type { TaskView } from "../session/workerConnection";
import { infoSections } from "./TaskCanvas";

const task: TaskView = {
  reservationSid: "WR3f13a5daff849b0883e1ddfc969379c9",
  status: "accepted",
  taskSid: "WT185a70862c5b582afef1b90529f17ecd",
  channel: "chat",
  queueName: "Everyone",
  priority: 0,
  attributes: { channelType: "web", name: "CHAT-IN | 📞" },
  taskCreatedAt: Date.parse("2026-12-04T20:19:20Z"),
  reservedAt: Date.parse("2026-12-04T20:19:24Z"),
};

describe("infoSections", () => {
  it("muestra los mismos datos que la pestaña Info de Flex", () => {
    const [taskContext, customerContext] = infoSections(task);
    expect(taskContext!.rows.map(([label]) => label)).toEqual([
      "Tipo de tarea",
      "Reserva creada el",
      "Prioridad",
      "Cola",
      "Task Sid",
      "Reservation Sid",
    ]);
    expect(Object.fromEntries(taskContext!.rows)).toMatchObject({
      "Tipo de tarea": "web",
      Prioridad: "0",
      Cola: "Everyone",
      "Task Sid": task.taskSid,
      "Reservation Sid": task.reservationSid,
    });
    expect(customerContext!.rows).toEqual([["Nombre / identificador del cliente", "CHAT-IN | 📞"]]);
  });

  it("sin channelType usa el canal (voz, pasivas)", () => {
    const [taskContext] = infoSections({ ...task, channel: "voice", attributes: {} });
    expect(taskContext!.rows[0]).toEqual(["Tipo de tarea", "voice"]);
  });
});
