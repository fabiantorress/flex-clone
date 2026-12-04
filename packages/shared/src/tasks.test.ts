import { describe, expect, it } from "vitest";
import { conversationSidOf, isBotAuthor } from "./tasks";

const CH = `CH${"a".repeat(32)}`;

describe("conversationSidOf", () => {
  it("lee conversationSid, conversation_sid o channelSid", () => {
    expect(conversationSidOf({ conversationSid: CH })).toBe(CH);
    expect(conversationSidOf({ conversation_sid: CH })).toBe(CH);
    expect(conversationSidOf({ channelSid: CH })).toBe(CH);
  });
  it("ignora valores que no son SIDs de conversación", () => {
    expect(conversationSidOf({ conversationSid: "x", channelSid: "IS123" })).toBeUndefined();
  });
});

describe("isBotAuthor", () => {
  it("reconoce al asistente virtual", () => {
    expect(isBotAuthor("Asistente Virtual")).toBe(true);
    expect(isBotAuthor("juan_40acuba_2Ecom")).toBe(false);
    expect(isBotAuthor(null)).toBe(false);
  });
});
