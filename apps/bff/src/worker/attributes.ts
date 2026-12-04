import type { SessionClaims, WorkerAttributes } from "@flex-clone/shared";

/**
 * Atributos del worker después de un login en el clon. Auth0 es la fuente de
 * verdad de quién es la persona (nombre, email, roles, company, team); el worker
 * conserva todo lo demás, y nunca se tocan las skills ni el `contact_uri`.
 */
export function buildWorkerAttributes(
  existing: WorkerAttributes | undefined,
  claims: SessionClaims,
  identity: string,
): WorkerAttributes {
  const base: WorkerAttributes = existing ?? {};
  return {
    ...base,
    contact_uri: base.contact_uri ?? `client:${identity}`,
    email: claims.email,
    full_name: claims.name,
    roles: claims.roles,
    company: claims.company ?? base.company,
    team: claims.team,
    public_identity: claims.publicIdentity ?? base.public_identity,
    desktop: "clone",
    routing: base.routing ?? { skills: [], levels: {} },
  };
}
