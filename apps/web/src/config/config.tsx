import { instanceConfigSchema, type InstanceConfig } from "@flex-clone/shared";
import { createContext, useContext, type ReactNode } from "react";

/** Lee y valida el `config.json` de la instancia, servido junto a la app (ADR 0002). */
export async function loadConfig(
  fetchFn: typeof fetch = fetch,
  url = "/config.json",
): Promise<InstanceConfig> {
  let response: Response;
  try {
    response = await fetchFn(url, { cache: "no-store" });
  } catch {
    throw new Error(`No se pudo descargar ${url}.`);
  }
  if (!response.ok) {
    throw new Error(`No se pudo descargar ${url} (HTTP ${response.status}).`);
  }
  const parsed = instanceConfigSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) {
    const fields = Object.keys(parsed.error.flatten().fieldErrors).join(", ");
    throw new Error(`${url} no es válido${fields ? `: revisa ${fields}` : ""}.`);
  }
  return parsed.data;
}

const ConfigContext = createContext<InstanceConfig | null>(null);

export function ConfigProvider({ value, children }: { value: InstanceConfig; children: ReactNode }) {
  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>;
}

export function useConfig(): InstanceConfig {
  const value = useContext(ConfigContext);
  if (!value) throw new Error("useConfig fuera de ConfigProvider");
  return value;
}
