import { describe, expect, it } from "vitest";
import { buildInteractionQuery, clientUserId, parseInteractions } from "./interactions";

describe("buildInteractionQuery", () => {
  it("arma la consulta como el plugin, con los datos de la tarea", () => {
    expect(
      buildInteractionQuery(
        {
          client: { userID: 962881, contact_telephone: ["+5355555555", "+5366666666"], email: "a@b.com" },
          context: { direction: "inbound" },
          task: { type: "App Report" },
        },
        "WT1",
        "WK1",
      ),
    ).toEqual({
      userId: 962881,
      phoneNumber: "+5355555555",
      email: "a@b.com",
      direction: "inbound",
      agent: "",
      motive: "",
      channel: "App Report",
      taskType: "App Report",
      workerSID: "WK1",
      taskId: "WT1",
    });
  });

  it("sin cliente no hay consulta (el plugin no muestra la tarjeta)", () => {
    expect(buildInteractionQuery({}, "WT1", "WK1")).toBeNull();
  });

  it("usa accountId si no hay userID", () => {
    expect(clientUserId({ accountId: "A1" })).toBe("A1");
  });
});

describe("parseInteractions", () => {
  it("devuelve las interacciones con quién las encontró", () => {
    expect(
      parseInteractions({ interactions: [{ interaction: { agent: "Ana" }, foundBy: "userId" }] }),
    ).toEqual([{ interaction: { agent: "Ana" }, foundBy: "userId" }]);
  });

  it("un errorMessage del Lambda es un error", () => {
    expect(() => parseInteractions({ errorMessage: "boom" })).toThrow();
  });

  it("sin interacciones, lista vacía", () => {
    expect(parseInteractions({})).toEqual([]);
  });
});
