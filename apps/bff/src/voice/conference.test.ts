import { describe, expect, it } from "vitest";
import { HttpError } from "../http/types";
import { conversationSidOf, customerCallSid, identifyParticipants, withConference } from "./conference";

const p = (callSid: string, label: string | null = null) => ({ callSid, label, hold: false });

describe("identifyParticipants", () => {
  it("el cliente es la llamada original de la tarea", () => {
    expect(identifyParticipants([p("CA_W"), p("CA_C"), p("CA_X")], "CA_W", "CA_C")).toEqual({
      worker: "CA_W",
      customer: "CA_C",
    });
  });

  it("sin call_sid usa la etiqueta customer", () => {
    expect(identifyParticipants([p("CA_W"), p("CA_X"), p("CA_C", "customer")], "CA_W", undefined))
      .toEqual({ worker: "CA_W", customer: "CA_C" });
  });

  it("sin pistas, si hay un solo otro participante, es el cliente", () => {
    expect(identifyParticipants([p("CA_W"), p("CA_C")], "CA_W", undefined)).toEqual({
      worker: "CA_W",
      customer: "CA_C",
    });
  });

  it("con varios participantes y sin pistas, el cliente queda sin identificar", () => {
    expect(identifyParticipants([p("CA_W"), p("CA_1"), p("CA_2")], "CA_W", undefined).customer).toBeNull();
  });

  it("rechaza una llamada de worker que no está en la conferencia", () => {
    expect(() => identifyParticipants([p("CA_C")], "CA_OTRA", "CA_C")).toThrow(HttpError);
  });
});

describe("withConference", () => {
  it("anota la conferencia como Flex y conserva el resto", () => {
    const attrs = withConference(
      { call_sid: "CA_C", context: { skill: "x" }, conference: { participants: { supervisor: "CA_S" } } },
      "CF1",
      { worker: "CA_W", customer: "CA_C" },
    );
    expect(attrs).toEqual({
      call_sid: "CA_C",
      context: { skill: "x" },
      conference: { sid: "CF1", participants: { supervisor: "CA_S", worker: "CA_W", customer: "CA_C" } },
    });
  });
});

describe("customerCallSid", () => {
  it("prefiere el participante anotado y si no, call_sid", () => {
    expect(customerCallSid({ call_sid: "CA_1", conference: { participants: { customer: "CA_2" } } })).toBe("CA_2");
    expect(customerCallSid({ call_sid: "CA_1" })).toBe("CA_1");
    expect(customerCallSid({})).toBeUndefined();
  });
});

describe("conversationSidOf", () => {
  const CH = `CH${"a".repeat(32)}`;
  it("lee conversationSid, conversation_sid o channelSid", () => {
    expect(conversationSidOf({ conversationSid: CH })).toBe(CH);
    expect(conversationSidOf({ conversation_sid: CH })).toBe(CH);
    expect(conversationSidOf({ channelSid: CH })).toBe(CH);
  });
  it("ignora valores que no son SIDs de conversación", () => {
    expect(conversationSidOf({ conversationSid: "x", channelSid: "IS123" })).toBeUndefined();
  });
});
