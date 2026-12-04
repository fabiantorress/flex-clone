import { z } from "zod";

/**
 * Configuración visual de una instancia (tenant × entorno), servida como
 * `config.json` junto a la app. Nada de esto se fija en el build (ADR 0002).
 * El login no se configura aquí: lo maneja el BFF en el mismo dominio (ADR 0012).
 */
export const instanceConfigSchema = z.object({
  instanceId: z.string().min(1), // p. ej. "acuba-dev"
  tenant: z.object({
    id: z.enum(["acuba", "cuballama"]),
    name: z.string().min(1),
  }),
  environment: z.enum(["dev", "prod"]),
  branding: z.object({
    logoUrl: z.string().min(1).optional(),
    logoWidth: z.number().positive().optional(),
    logoHeight: z.number().positive().optional(),
    /** Muestra la marca "DEV" en el encabezado en lugar del logo. */
    showDevBadge: z.boolean().default(false),
    /** Colores en cualquier formato CSS. Se aplican como variables CSS. */
    colors: z.object({
      primary: z.string().min(1),
      primaryForeground: z.string().min(1),
      sidebar: z.string().min(1),
      sidebarForeground: z.string().min(1),
      sidebarAccent: z.string().min(1),
    }),
  }),
});

export type InstanceConfig = z.infer<typeof instanceConfigSchema>;
