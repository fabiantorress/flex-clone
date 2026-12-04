import { describe, expect, it } from "vitest";
import { decodeIdentity, displayCustomerName, whoIs } from "./ChatPanel";

describe("decodeIdentity", () => {
  it("decodifica la identity de Flex solo para mostrar", () => {
    expect(decodeIdentity("juan_2Eperez_40acuba_2Ecom")).toBe("juan.perez@acuba.com");
    expect(decodeIdentity("simple")).toBe("simple");
  });
});

describe("displayCustomerName", () => {
  it("usa el nombre si es un nombre y 'Cliente' si es una identity anónima", () => {
    expect(displayCustomerName("María López")).toBe("María López");
    expect(displayCustomerName("FX13bf0adf3d056eb7c6ee5570d397a8db")).toBe("Cliente");
    expect(displayCustomerName(undefined)).toBe("Cliente");
  });
});

describe("whoIs", () => {
  it("distingue al agente, al bot y al cliente", () => {
    expect(whoIs("yo", "yo", [])).toBe("me");
    expect(whoIs("Asistente Virtual", "yo", [])).toBe("bot");
    expect(whoIs("whatsapp:+5355555555", "yo", [])).toBe("customer");
    expect(whoIs("visitante-123", "yo", ["visitante-123"])).toBe("customer");
    expect(whoIs("otro_40acuba_2Ecom", "yo", [])).toBe("other");
    expect(whoIs("ACuba Att Cte", "yo", [])).toBe("other");
    expect(whoIs("FX13bf0adf3d056eb7c6ee5570d397a8db", "yo", [])).toBe("customer");
  });
});
