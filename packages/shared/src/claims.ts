import { z } from "zod";

export const ROLES = ["agent", "supervisor", "admin", "wfo.full_access", "wfo.team_leader"] as const;
export type Role = (typeof ROLES)[number];

/**
 * Quién es la persona con sesión. Sale del login de Auth0 (sub, email, nombre)
 * y de su `app_metadata` (roles, company, team), el mismo que administra hoy el
 * plugin de User Management.
 */
export const sessionClaimsSchema = z.object({
  sub: z.string().min(1),
  email: z.string().email(),
  name: z.string().min(1),
  roles: z.array(z.string()).default([]),
  company: z.string().min(1).nullable().default(null),
  team: z.array(z.string()).default([]),
  publicIdentity: z.string().min(1).nullable().default(null),
});

export type SessionClaims = z.infer<typeof sessionClaimsSchema>;

export function hasRole(roles: readonly string[], ...wanted: Role[]): boolean {
  return wanted.some((role) => roles.includes(role));
}

export function isSupervisorOrAdmin(roles: readonly string[]): boolean {
  return hasRole(roles, "supervisor", "admin");
}
