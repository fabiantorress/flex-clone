import { describe, expect, it } from "vitest";
import { HttpError } from "../http/types";
import { parseCookies, serializeCookie } from "./cookies";
import { toSessionClaims } from "./profile";
import { SessionCodec } from "./sessionCodec";

describe("toSessionClaims", () => {
  it("lee roles, company, team y public_identity del app_metadata", () => {
    expect(
      toSessionClaims("auth0|1", {
        email: "a@acuba.com",
        name: "Ana",
        app_metadata: {
          company: "ac",
          public_identity: "ana",
          flex: { roles: ["supervisor"], team: ["envios", "mercado"] },
        },
      }),
    ).toEqual({
      sub: "auth0|1",
      email: "a@acuba.com",
      name: "Ana",
      roles: ["supervisor"],
      company: "ac",
      team: ["envios", "mercado"],
      publicIdentity: "ana",
    });
  });

  it("sin nombre usa el email; sin company ni team quedan vacíos", () => {
    const claims = toSessionClaims("auth0|1", {
      email: "a@acuba.com",
      app_metadata: { flex: { roles: ["agent"] } },
    });
    expect(claims).toMatchObject({ name: "a@acuba.com", company: null, team: [] });
  });

  it("sin roles no se puede entrar", () => {
    expect(() => toSessionClaims("auth0|1", { email: "a@acuba.com" })).toThrow(HttpError);
  });

  it("sin email no se puede entrar", () => {
    expect(() =>
      toSessionClaims("auth0|1", { app_metadata: { flex: { roles: ["agent"] } } }),
    ).toThrow(/email/);
  });
});

describe("SessionCodec", () => {
  const now = new Date("2026-12-04T12:00:00Z");

  it("cifra y descifra", async () => {
    const codec = new SessionCodec("s".repeat(64), () => now);
    const sealed = await codec.seal({ sub: "x" }, new Date(now.getTime() + 60_000));
    expect(sealed).not.toContain("sub");
    expect(await codec.unseal<{ sub: string }>(sealed)).toMatchObject({ sub: "x" });
  });

  it("con otra clave no descifra", async () => {
    const sealed = await new SessionCodec("a".repeat(64), () => now).seal(
      { sub: "x" },
      new Date(now.getTime() + 60_000),
    );
    expect(await new SessionCodec("b".repeat(64), () => now).unseal(sealed)).toBeNull();
  });

  it("exige una clave de al menos 32 caracteres", () => {
    expect(() => new SessionCodec("corta")).toThrow(/32/);
  });
});

describe("cookies", () => {
  it("serializa como cookie de sesión segura", () => {
    expect(serializeCookie("a", "b c", { maxAgeSeconds: 60, secure: true })).toBe(
      "a=b%20c; Path=/; HttpOnly; SameSite=Lax; Max-Age=60; Secure",
    );
  });

  it("parsea el header Cookie", () => {
    expect(parseCookies("a=1; b=x%20y; raro")).toEqual({ a: "1", b: "x y" });
  });
});
