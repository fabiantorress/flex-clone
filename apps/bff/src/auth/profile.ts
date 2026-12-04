import { sessionClaimsSchema, type SessionClaims } from "@flex-clone/shared";
import { HttpError } from "../http/types";

/** Lo que devuelve la Management API de Auth0 para un usuario (solo lo que usamos). */
export interface Auth0User {
  user_id?: string;
  email?: string;
  name?: string;
  app_metadata?: {
    company?: string;
    public_identity?: string;
    flex?: { roles?: string[]; team?: string[] };
  };
}

/**
 * Datos de la persona a partir de su usuario de Auth0. El `app_metadata` tiene
 * la forma que administra hoy el plugin de User Management:
 * `company`, `public_identity` y `flex.{roles, team}`.
 */
export function toSessionClaims(sub: string, user: Auth0User): SessionClaims {
  const metadata = user.app_metadata ?? {};
  const parsed = sessionClaimsSchema.safeParse({
    sub,
    email: user.email,
    name: user.name || user.email,
    roles: Array.isArray(metadata.flex?.roles) ? metadata.flex.roles : [],
    company: metadata.company || null,
    team: Array.isArray(metadata.flex?.team) ? metadata.flex.team : [],
    publicIdentity: metadata.public_identity || null,
  });

  if (!parsed.success) {
    throw new HttpError(
      403,
      "invalid_profile",
      "El usuario de Auth0 no tiene email o su app_metadata no es válido.",
      Object.keys(parsed.error.flatten().fieldErrors),
    );
  }
  if (parsed.data.roles.length === 0) {
    throw new HttpError(403, "no_role", "La persona no tiene ningún rol asignado en Auth0.");
  }
  return parsed.data;
}
