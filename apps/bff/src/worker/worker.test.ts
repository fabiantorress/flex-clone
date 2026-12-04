import type { SessionClaims, WorkerAttributes } from "@flex-clone/shared";
import { describe, expect, it, vi } from "vitest";
import { HttpError } from "../http/types";
import { buildWorkerAttributes } from "./attributes";
import { flexIdentity, identityOf } from "./identity";
import { syncWorker } from "./sync";
import { FakeTaskRouter } from "../testing/fakes";

const claims: SessionClaims = {
  sub: "auth0|1",
  email: "juan.perez@acuba.com",
  name: "Juan Pérez",
  roles: ["agent"],
  company: "ac",
  team: ["mercado"],
  publicIdentity: "jperez",
};

describe("flexIdentity", () => {
  it("codifica todo lo que no sea letra o dígito como _HEX", () => {
    expect(flexIdentity("juan.perez@acuba.com")).toBe("juan_2Eperez_40acuba_2Ecom");
    expect(flexIdentity("a_b+c@x.io")).toBe("a_5Fb_2Bc_40x_2Eio");
  });

  it("coincide con un worker real creado por el SSO de Flex en ACuba-dev", () => {
    // Mismo formato que client:<usuario>_40gmail_2Ecom de un worker existente.
    expect(flexIdentity("agente@gmail.com")).toBe("agente_40gmail_2Ecom");
  });

  it("codifica caracteres no ASCII byte por byte en UTF-8", () => {
    expect(flexIdentity("ñ@x.io")).toBe("_C3_B1_40x_2Eio");
  });
});

describe("identityOf", () => {
  it("usa la identity del contact_uri", () => {
    expect(
      identityOf({ sid: "WK1", friendlyName: "otro", attributes: { contact_uri: "client:abc" } }),
    ).toBe("abc");
  });

  it("sin contact_uri usa el nombre del worker", () => {
    expect(identityOf({ sid: "WK1", friendlyName: "abc", attributes: {} })).toBe("abc");
  });
});

describe("buildWorkerAttributes", () => {
  const existing: WorkerAttributes = {
    contact_uri: "client:flex_identity",
    email: "viejo@acuba.com",
    full_name: "Nombre viejo",
    roles: ["admin"],
    company: "cll",
    team: ["viejo"],
    routing: { skills: ["in_chat_cll"], levels: { in_chat_cll: 2 } },
    image_url: "https://img",
    algo_de_un_plugin: { x: 1 },
  };

  it("pisa los datos de la persona desde Auth0 y marca desktop clone", () => {
    const attrs = buildWorkerAttributes(existing, claims, "ignorada");
    expect(attrs).toMatchObject({
      email: "juan.perez@acuba.com",
      full_name: "Juan Pérez",
      roles: ["agent"],
      company: "ac",
      team: ["mercado"],
      public_identity: "jperez",
      desktop: "clone",
    });
  });

  it("conserva contact_uri, routing y atributos desconocidos", () => {
    const attrs = buildWorkerAttributes(existing, claims, "ignorada");
    expect(attrs.contact_uri).toBe("client:flex_identity");
    expect(attrs.routing).toEqual({ skills: ["in_chat_cll"], levels: { in_chat_cll: 2 } });
    expect(attrs.image_url).toBe("https://img");
    expect(attrs.algo_de_un_plugin).toEqual({ x: 1 });
  });

  it("si Auth0 no trae company ni public_identity, conserva los del worker", () => {
    const attrs = buildWorkerAttributes(
      { ...existing, public_identity: "viejo" },
      { ...claims, company: null, publicIdentity: null },
      "x",
    );
    expect(attrs.company).toBe("cll");
    expect(attrs.public_identity).toBe("viejo");
  });

  it("un worker nuevo arranca sin skills y con contact_uri de su identity", () => {
    const attrs = buildWorkerAttributes(undefined, claims, "nueva");
    expect(attrs.contact_uri).toBe("client:nueva");
    expect(attrs.routing).toEqual({ skills: [], levels: {} });
  });
});

describe("syncWorker", () => {
  it("reusa el worker existente con su identity", async () => {
    const tr = new FakeTaskRouter();
    tr.addWorker({
      sid: "WK1",
      friendlyName: "juan_flex",
      attributes: { email: claims.email, contact_uri: "client:juan_flex" },
    });

    const result = await syncWorker(tr, claims);

    expect(result).toMatchObject({ identity: "juan_flex", created: false });
    expect(tr.workers.get("WK1")?.attributes.desktop).toBe("clone");
  });

  it("crea el worker si no existe", async () => {
    const tr = new FakeTaskRouter();

    const result = await syncWorker(tr, claims);

    expect(result.created).toBe(true);
    expect(result.identity).toBe("juan_2Eperez_40acuba_2Ecom");
    expect(result.worker.friendlyName).toBe("juan_2Eperez_40acuba_2Ecom");
  });

  it("con email repetido elige el worker con la identity del SSO de Flex", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const tr = new FakeTaskRouter();
    tr.addWorker({
      sid: "WK_SSO",
      friendlyName: claims.email,
      attributes: { email: claims.email, contact_uri: "client:juan_2Eperez_40acuba_2Ecom" },
    });
    tr.addWorker({
      sid: "WK_VIEJO",
      friendlyName: "juan.perez",
      attributes: { email: claims.email, contact_uri: "client:juan.perez" },
    });

    const result = await syncWorker(tr, claims);

    expect(result.worker.sid).toBe("WK_SSO");
    expect(tr.workers.get("WK_VIEJO")?.attributes.desktop).toBeUndefined();
  });

  it("falla si hay varios workers con el email y ninguno (o más de uno) es del SSO", async () => {
    const tr = new FakeTaskRouter();
    tr.addWorker({ sid: "WK1", friendlyName: "a", attributes: { email: claims.email } });
    tr.addWorker({ sid: "WK2", friendlyName: "b", attributes: { email: claims.email } });

    await expect(syncWorker(tr, claims)).rejects.toBeInstanceOf(HttpError);
  });

  it("reusa un worker viejo (identity = parte local del email) si es el único", async () => {
    const tr = new FakeTaskRouter();
    tr.addWorker({
      sid: "WK_VIEJO",
      friendlyName: "juan.perez",
      attributes: { email: claims.email, contact_uri: "client:juan.perez" },
    });

    const result = await syncWorker(tr, claims);

    expect(result).toMatchObject({ identity: "juan.perez", created: false });
  });
});
