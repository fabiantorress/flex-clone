import { describe, expect, it } from "vitest";
import { buildActionList, clientInfoRank } from "./actions";

describe("buildActionList", () => {
  it("primero la información de la tarea y después task_actions por order, con su título", () => {
    const list = buildActionList(
      {
        client: { userID: 1 },
        task_actions: {
          SMS_Out: { order: 3, action_title: "Enviar SMS", active: "true" },
          Motive: { order: 1, action_title: "Motivo de la interacción", active: true },
          CRM_Note: { order: 2 },
        },
      },
      "acuba",
    );
    expect(list.map((a) => [a.key, a.title])).toEqual([
      ["client", "Cliente"],
      ["task", "Tarea"],
      ["context", "Información contextual"],
      ["Motive", "Motivo de la interacción"],
      ["CRM_Note", "Nota para CRM"],
      ["SMS_Out", "Enviar SMS"],
    ]);
  });

  it("agrega Detalles de Orden si hay orderID, y Relacionar cliente si no hay cliente", () => {
    const keys = buildActionList({ task: { orderID: "O1" } }, "acuba").map((a) => a.key);
    expect(keys).toEqual(["client", "task", "context", "orderInfo", "clientToTask"]);
  });

  it("Promociones solo con cliente y fuera de ACuba", () => {
    expect(buildActionList({ client: { userID: 1 } }, "cuballama").map((a) => a.key)).toContain("promotionTiles");
    expect(buildActionList({ client: { userID: 1 } }, "acuba").map((a) => a.key)).not.toContain("promotionTiles");
  });

  it("marca cuáles ya están portadas", () => {
    const list = buildActionList({ task_actions: { Motive: { order: 1 } } }, "acuba");
    expect(list.find((a) => a.key === "client")?.ready).toBe(true);
    expect(list.find((a) => a.key === "Motive")?.ready).toBe(false);
  });
});

describe("clientInfoRank", () => {
  it("ordena userID, nombre, teléfono y email primero", () => {
    const keys = ["email", "Otro", "Nombre", "userID", "contact_telephone"];
    expect([...keys].sort((a, b) => clientInfoRank(a) - clientInfoRank(b))).toEqual([
      "userID",
      "Nombre",
      "contact_telephone",
      "email",
      "Otro",
    ]);
  });
});
