import type { SessionClaims } from "@flex-clone/shared";
import { HttpError } from "../http/types";
import type { TaskRouterGateway, WorkerRecord } from "../ports";
import { buildWorkerAttributes } from "./attributes";
import { flexIdentity, identityOf } from "./identity";

export interface SyncedWorker {
  worker: WorkerRecord;
  identity: string;
  created: boolean;
}

/**
 * Elige el worker de la persona entre los que tienen su email. Si hay más de
 * uno, gana el que tiene la identity del SSO de Flex (el que Flex usaría). En
 * ACuba-dev hay workers viejos con email repetido, creados antes del SSO o a
 * mano, con la parte local del email como identity.
 */
export function pickWorker(matches: WorkerRecord[], email: string): WorkerRecord | undefined {
  if (matches.length <= 1) return matches[0];

  const ssoIdentity = flexIdentity(email);
  const sso = matches.filter((w) => identityOf(w) === ssoIdentity);
  if (sso.length === 1) {
    const others = matches.filter((w) => w !== sso[0]).map((w) => w.sid);
    console.warn(`Hay ${matches.length} workers con el mismo email; se usa ${sso[0]!.sid} (SSO) e ignora ${others.join(", ")}`);
    return sso[0];
  }

  throw new HttpError(
    409,
    "duplicate_workers",
    `Hay ${matches.length} workers con el email ${email} y no se puede saber cuál es el de Flex. Hay que dejar uno solo.`,
    matches.map((w) => w.sid),
  );
}

/**
 * Busca el worker de la persona por email. Si existe (creado por Flex), lo
 * reusa con su identity; si no, lo crea con identity en formato Flex. En ambos
 * casos sincroniza los atributos desde Auth0.
 */
export async function syncWorker(
  taskRouter: TaskRouterGateway,
  claims: SessionClaims,
): Promise<SyncedWorker> {
  const existing = pickWorker(await taskRouter.findWorkersByEmail(claims.email), claims.email);

  if (existing) {
    const identity = identityOf(existing);
    const attributes = buildWorkerAttributes(existing.attributes, claims, identity);
    const worker = await taskRouter.updateWorkerAttributes(existing.sid, attributes);
    return { worker, identity, created: false };
  }

  const identity = flexIdentity(claims.email);
  const attributes = buildWorkerAttributes(undefined, claims, identity);
  const worker = await taskRouter.createWorker(identity, attributes);
  return { worker, identity, created: true };
}
