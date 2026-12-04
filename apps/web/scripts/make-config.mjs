#!/usr/bin/env node
/**
 * Genera apps/web/public/config.json a partir del .env que ya existe del
 * plugin callcentrever2 (COMPANY para los colores y LOGO_URL), sin copiar
 * valores a mano. El login no va aquí: lo maneja el BFF (ADR 0012).
 *
 * Uso:
 *   node scripts/make-config.mjs --instance acuba-dev [--twilio-dir ../../../twilio]
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";

const { values: args } = parseArgs({
  options: {
    instance: { type: "string" },
    "twilio-dir": { type: "string", default: "../../../twilio" },
  },
});

const INSTANCES = {
  "acuba-dev": { tenant: "acuba", name: "ACuba", env: "dev", plugin: "acuba-dev" },
  "acuba-prod": { tenant: "acuba", name: "ACuba", env: "prod", plugin: "acuba-prod" },
  "cuballama-dev": { tenant: "cuballama", name: "Cuballama", env: "dev", plugin: "cuballama-dev" },
  "cuballama-prod": { tenant: "cuballama", name: "Cuballama", env: "prod", plugin: "cuballama-prod" },
};

// Colores de la barra lateral que hoy pone callcentrever2 (getColorsOverride en
// utils/helpers.js), elegidos por su variable COMPANY: "cuballama", "acuba" o
// cualquier otro valor (por ejemplo acuba_dev), que usa naranja.
function colorsFor(company) {
  if (company === "cuballama") return { sidebar: "rgb(48, 69, 130)", sidebarAccent: "rgb(31, 48, 76)" };
  if (company === "acuba") return { sidebar: "#A82222", sidebarAccent: "rgb(31, 48, 76)" };
  return { sidebar: "#FF8800", sidebarAccent: "#CC5500" };
}

const instance = INSTANCES[args.instance ?? ""];
if (!instance) {
  console.error(`Falta --instance (${Object.keys(INSTANCES).join(", ")}).`);
  process.exit(1);
}

// Carga el .env en el entorno del proceso; los valores no se imprimen nunca.
process.loadEnvFile(resolve(args["twilio-dir"], `flex/callcentrever2/.env.${instance.plugin}`));

const colors = colorsFor(process.env.COMPANY);
const config = {
  instanceId: args.instance,
  tenant: { id: instance.tenant, name: instance.name },
  environment: instance.env,
  branding: {
    showDevBadge: instance.env === "dev",
    ...(process.env.LOGO_URL ? { logoUrl: process.env.LOGO_URL } : {}),
    // Medidas del logo que usa hoy callcentrever2 (components/Logo/Logo.js).
    ...(instance.tenant === "cuballama"
      ? { logoWidth: 140, logoHeight: 20 }
      : { logoWidth: 90, logoHeight: 35 }),
    colors: {
      // Botones y acciones en azul, como Flex en todos los tenants; el color del
      // tenant va solo en la barra lateral.
      primary: "#0263e0",
      primaryForeground: "#ffffff",
      sidebar: colors.sidebar,
      sidebarForeground: "#ffffff",
      sidebarAccent: colors.sidebarAccent,
    },
  },
};

const out = resolve(import.meta.dirname, "../public/config.json");
writeFileSync(out, `${JSON.stringify(config, null, 2)}\n`);
console.log(`Escrito ${out} para ${args.instance}.`);
