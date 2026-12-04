import type { InstanceConfig } from "@flex-clone/shared";

/** Aplica los colores del tenant como variables CSS (ADR 0011). */
export function applyTheme(config: InstanceConfig, root: HTMLElement = document.documentElement) {
  const { colors } = config.branding;
  const vars: Record<string, string> = {
    "--primary": colors.primary,
    "--primary-foreground": colors.primaryForeground,
    "--ring": colors.primary,
    "--sidebar": colors.sidebar,
    "--sidebar-foreground": colors.sidebarForeground,
    "--sidebar-accent": colors.sidebarAccent,
  };
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);

  const env = config.environment === "dev" ? " (DEV)" : "";
  document.title = `${config.tenant.name} · Contact Center${env}`;
}
