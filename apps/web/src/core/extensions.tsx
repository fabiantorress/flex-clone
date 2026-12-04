import type { ActionPayloads, SlotName } from "@flex-clone/shared";
import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ComponentType,
  type ReactNode,
} from "react";
import { ActionBus } from "./actions";
import { SlotRegistry } from "./slots";

/**
 * Un módulo agrega funcionalidad a la app (ADR 0003): registra componentes en
 * zonas, listeners o reemplazos de acciones y, si necesita correr algo mientras
 * hay sesión (por ejemplo el heartbeat), un componente de fondo.
 */
export interface AppModule {
  name: string;
  register(ctx: { actions: ActionBus<ActionPayloads>; slots: SlotRegistry }): void;
  /** Componentes sin interfaz que se montan dentro de la sesión. */
  background?: ComponentType[];
  /** Vistas extra en la barra lateral (por ejemplo, Herramientas). */
  views?: NavView[];
}

export interface NavView {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  component: ComponentType;
  supervisorOnly?: boolean;
}

export interface Extensions {
  actions: ActionBus<ActionPayloads>;
  slots: SlotRegistry;
  modules: AppModule[];
}

export function createExtensions(modules: AppModule[]): Extensions {
  const extensions = { actions: new ActionBus<ActionPayloads>(), slots: new SlotRegistry(), modules };
  for (const module of modules) module.register(extensions);
  return extensions;
}

const ExtensionsContext = createContext<Extensions | null>(null);

export function ExtensionsProvider({ value, children }: { value: Extensions; children: ReactNode }) {
  return <ExtensionsContext.Provider value={value}>{children}</ExtensionsContext.Provider>;
}

export function useExtensions(): Extensions {
  const value = useContext(ExtensionsContext);
  if (!value) throw new Error("useExtensions fuera de ExtensionsProvider");
  return value;
}

export function useActions(): ActionBus<ActionPayloads> {
  return useExtensions().actions;
}

/** Muestra los componentes que los módulos registraron en la zona. */
export function Slot({
  name,
  props = {},
  fallback = null,
}: {
  name: SlotName;
  props?: Record<string, unknown>;
  fallback?: ReactNode;
}) {
  const { slots } = useExtensions();
  const entries = useSyncExternalStore(
    (listener) => slots.subscribe(listener),
    () => slots.get(name),
  );
  const visible = entries.filter((entry) => !entry.if || entry.if(props));
  if (visible.length === 0) return <>{fallback}</>;
  return (
    <>
      {visible.map(({ key, component: Component }) => (
        <Component key={key} {...props} />
      ))}
    </>
  );
}
