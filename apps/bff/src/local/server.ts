import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { parseEnv } from "node:util";
import { bootstrap } from "../bootstrap";

/**
 * Servidor local para desarrollo: el mismo `createApp` que la Lambda, contra la
 * instancia dev. La app web lo usa a través del proxy de Vite (mismo dominio).
 *
 * Variables, en orden de prioridad:
 * 1. `apps/bff/.env.local` (ver `.env.example`).
 * 2. Los archivos de `ENV_FILES` (separados por coma), por ejemplo los `.env`
 *    de los serverless actuales. Si dos definen la misma variable, gana el primero.
 * 3. `AUTH0_M2M_ENV_FILE`: el `.env` del serverless `auth0`. Su AUTH0_CLIENT_ID y
 *    AUTH0_CLIENT_SECRET son los de la aplicación M2M, así que se cargan como
 *    AUTH0_M2M_CLIENT_ID / AUTH0_M2M_CLIENT_SECRET para no pisar los de la app.
 */
process.loadEnvFile?.(".env.local");
for (const file of (process.env.ENV_FILES ?? "").split(",").map((f) => f.trim()).filter(Boolean)) {
  process.loadEnvFile(file);
}
if (process.env.AUTH0_M2M_ENV_FILE) {
  const m2m = parseEnv(readFileSync(process.env.AUTH0_M2M_ENV_FILE, "utf8"));
  process.env.AUTH0_M2M_CLIENT_ID ??= m2m.AUTH0_CLIENT_ID;
  process.env.AUTH0_M2M_CLIENT_SECRET ??= m2m.AUTH0_CLIENT_SECRET;
  process.env.AUTH0_DOMAIN ??= m2m.AUTH0_DOMAIN;
}

const port = Number(process.env.PORT ?? 8787);
const app = bootstrap(process.env);

createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const body = Buffer.concat(chunks).toString("utf8");

  const headers: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(req.headers)) {
    headers[key.toLowerCase()] = Array.isArray(value) ? value.join(",") : value;
  }

  const url = new URL(req.url ?? "/", `http://localhost:${port}`);
  const result = await app({
    method: req.method ?? "GET",
    path: url.pathname,
    headers,
    query: Object.fromEntries(url.searchParams),
    ...(body ? { body } : {}),
  });

  res.writeHead(result.status, {
    ...result.headers,
    ...(result.cookies?.length ? { "Set-Cookie": result.cookies } : {}),
  });
  res.end(result.body);
}).listen(port, () => {
  console.log(`BFF local en http://localhost:${port}`);
});
