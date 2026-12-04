import { describe, expect, it } from "vitest";
import { readTwilioSecret } from "./credentials";

describe("readTwilioSecret", () => {
  it("lee las credenciales con los nombres de los serverless actuales", () => {
    const secret = readTwilioSecret({
      ACCOUNT_SID: "AC1",
      WORKSPACE_SID: "WS1",
      TWILIO_API_KEY: "SK1",
      TWILIO_API_SECRET: "s",
      FLEX_AGENT_CONNECTION_SYNC_SERVICE_SID: "IS1",
      CONVERSATION_SERVICE_SID: "IS2",
    });
    expect(secret.WORKSPACE_SID).toBe("WS1");
  });

  it("el error nombra las claves que faltan sin mostrar valores", () => {
    let message = "";
    try {
      readTwilioSecret({
        ACCOUNT_SID: "AC1",
        TWILIO_API_KEY: "no-empieza-con-SK",
        TWILIO_API_SECRET: "secreto",
      });
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toContain("WORKSPACE_SID");
    expect(message).toContain("TWILIO_API_KEY");
    expect(message).not.toContain("secreto");
    expect(message).not.toContain("no-empieza-con-SK");
  });
});
