import { describe, expect, it } from "vitest";
import { readEnv, skillCatalogUrl } from "./env";

const base = {
  AUTH0_DOMAIN: "x.us.auth0.com",
  AUTH0_CLIENT_ID: "cid",
  AUTH0_CLIENT_SECRET: "csecret",
  AUTH0_SECRET: "s".repeat(64),
  APP_BASE_URL: "http://localhost:5173/",
  AUTH0_M2M_CLIENT_ID: "m2m",
  AUTH0_M2M_CLIENT_SECRET: "m2msecret",
  WORKERCOMPANY: "ac_dev",
  URL_GLOBAL_SERVICE: "https://global-services.twil.io/algun/path",
};

describe("readEnv", () => {
  it("informa solo los nombres de las variables que faltan", () => {
    expect(() => readEnv({ ...base, AUTH0_DOMAIN: undefined, AUTH0_SECRET: "corto" })).toThrow(
      "Faltan o son inválidas estas variables del BFF: AUTH0_DOMAIN, AUTH0_SECRET",
    );
  });

  it("quita la barra final de APP_BASE_URL", () => {
    expect(readEnv(base).APP_BASE_URL).toBe("http://localhost:5173");
  });
});

describe("skillCatalogUrl", () => {
  it("usa la raíz del dominio de global-services", () => {
    expect(skillCatalogUrl(readEnv(base))).toBe(
      "https://global-services.twil.io/company/company-v3.json",
    );
  });

  it("SKILL_CATALOG_URL tiene prioridad", () => {
    expect(skillCatalogUrl(readEnv({ ...base, SKILL_CATALOG_URL: "./c.json" }))).toBe("./c.json");
  });
});
