import { z } from "zod";

/**
 * Configuración del BFF. Donde el concepto ya existe, se usa el mismo nombre de
 * variable:
 * - AUTH0_DOMAIN, AUTH0_CLIENT_ID, AUTH0_CLIENT_SECRET, AUTH0_SECRET, APP_BASE_URL:
 *   los mismos de `customer-360` (aplicación Regular Web de Auth0, ADR 0012)
 * - AUTH0_M2M_CLIENT_ID / AUTH0_M2M_CLIENT_SECRET: la aplicación Machine-to-Machine
 *   del serverless `auth0` (allí se llaman AUTH0_CLIENT_ID / AUTH0_CLIENT_SECRET;
 *   en local se mapean desde su .env con AUTH0_M2M_ENV_FILE)
 * - WORKERCOMPANY, URL_GLOBAL_SERVICE: plugin `callcentrever2`
 * Las credenciales de Twilio están en `twilio/credentials.ts`.
 */
const envSchema = z.object({
  AUTH0_DOMAIN: z.string().min(1),
  AUTH0_CLIENT_ID: z.string().min(1),
  AUTH0_CLIENT_SECRET: z.string().min(1),
  /** Clave para cifrar la cookie de sesión (`openssl rand -hex 32`), como en customer-360. */
  AUTH0_SECRET: z.string().min(32),
  /** URL donde corre la app (la web y el BFF comparten dominio). */
  APP_BASE_URL: z
    .string()
    .url()
    .transform((url) => url.replace(/\/+$/, "")),
  AUTH0_M2M_CLIENT_ID: z.string().min(1),
  AUTH0_M2M_CLIENT_SECRET: z.string().min(1),
  WORKERCOMPANY: z.string().min(1),
  URL_GLOBAL_SERVICE: z.string().url(),
  /** Nuevo, opcional: URL o ruta del catálogo si no se usa el de `global-services`. */
  SKILL_CATALOG_URL: z.string().min(1).optional(),
  /** Nuevo: nombre de la actividad a la que pasa el agente al cerrar sesión. */
  OFFLINE_ACTIVITY_NAME: z.string().min(1).default("Offline"),
  TOKEN_TTL_SECONDS: z.coerce.number().int().min(300).max(86_400).default(3600),
  /** Historial de interacciones (serverlesscallcentrever2). Sin ellas, la tarjeta no se muestra. */
  URL_INTERACTION_PULL: z.string().url().optional(),
  AWS_API_KEY: z.string().min(1).optional(),
  /** Duración de la sesión; después hay que volver a iniciar sesión. */
  SESSION_TTL_HOURS: z.coerce.number().min(1).max(72).default(12),
});

export type Env = z.infer<typeof envSchema>;

export function readEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const keys = Object.keys(parsed.error.flatten().fieldErrors).join(", ");
    throw new Error(`Faltan o son inválidas estas variables del BFF: ${keys}`);
  }
  return parsed.data;
}

/**
 * `company-v3.json` vive en la raíz del dominio de `global-services`, igual
 * que lo lee `skills/pull-skill-v3` (`https://${DOMAIN_NAME}/company/...`).
 * Se usa solo el origen de URL_GLOBAL_SERVICE, sin importar su path.
 */
export function skillCatalogUrl(env: Env): string {
  return env.SKILL_CATALOG_URL ?? `${new URL(env.URL_GLOBAL_SERVICE).origin}/company/company-v3.json`;
}
