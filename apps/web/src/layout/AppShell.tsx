import { isSupervisorOrAdmin, SLOTS } from "@flex-clone/shared";
import { Headset, ListOrdered, Moon, Sun, Users, type LucideIcon } from "lucide-react";
import { useState, type ComponentType } from "react";
import { useConfig } from "../config/config";
import { Slot, useExtensions } from "../core/extensions";
import { cn } from "../lib/utils";
import { useSession } from "../session/SessionProvider";
import { useThemeMode } from "../theme/mode";
import { AgentDesktop } from "../views/AgentDesktop";
import { PlaceholderView } from "../views/PlaceholderView";
import { ActivityMenu } from "./ActivityMenu";
import { ProfileMenu } from "./ProfileMenu";

type ViewId = string;

interface NavItem {
  id: ViewId;
  label: string;
  icon: LucideIcon | ComponentType<{ className?: string }>;
  supervisorOnly: boolean;
  component?: ComponentType;
}

const NAV: NavItem[] = [
  { id: "agent", label: "Agente", icon: Headset, supervisorOnly: false },
  { id: "teams", label: "Teams", icon: Users, supervisorOnly: true },
  { id: "queues", label: "Colas", icon: ListOrdered, supervisorOnly: true },
];

/**
 * Layout de Flex: encabezado arriba, barra lateral de íconos a la izquierda y la
 * vista activa. En pantallas chicas la barra pasa abajo.
 */
export function AppShell() {
  const { person } = useSession();
  const { modules } = useExtensions();
  const [view, setView] = useState<ViewId>("agent");
  const moduleViews: NavItem[] = modules.flatMap((m) =>
    (m.views ?? []).map((v) => ({ ...v, supervisorOnly: v.supervisorOnly ?? false })),
  );
  const items = [...NAV, ...moduleViews].filter(
    (item) => !item.supervisorOnly || isSupervisorOrAdmin(person.roles),
  );
  const ModuleView = moduleViews.find((v) => v.id === view)?.component;

  return (
    <div className="flex h-full flex-col">
      <MainHeader />
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <nav
          aria-label="Navegación"
          className="order-last flex shrink-0 justify-around bg-sidebar text-sidebar-foreground md:order-first md:w-[52px] md:flex-col md:justify-start"
        >
          {items.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              title={label}
              aria-label={label}
              aria-current={view === id ? "page" : undefined}
              onClick={() => setView(id)}
              className={cn(
                "flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] opacity-85 transition hover:bg-black/15 hover:opacity-100 md:h-[52px] md:flex-none md:py-0",
                view === id && "bg-black/20 opacity-100 md:shadow-[inset_3px_0_0_0_currentColor]",
              )}
            >
              <Icon className="size-5" />
              <span className="md:sr-only">{label}</span>
            </button>
          ))}
        </nav>
        <main className="min-h-0 min-w-0 flex-1">
          {view === "agent" && <AgentDesktop />}
          {view === "teams" && <PlaceholderView title="Teams" milestone="M5" />}
          {view === "queues" && <PlaceholderView title="Colas en tiempo real" milestone="M5" />}
          {ModuleView && <ModuleView />}
        </main>
      </div>
    </div>
  );
}

function MainHeader() {
  const { branding, tenant } = useConfig();
  return (
    <header className="flex h-[52px] shrink-0 items-center gap-2 bg-header px-3 text-header-foreground sm:gap-4 sm:px-4">
      {branding.showDevBadge ? (
        <span className="text-xl font-bold tracking-wide sm:text-2xl" title={`${tenant.name} DEV`}>
          DEV
        </span>
      ) : branding.logoUrl ? (
        <img
          src={branding.logoUrl}
          alt={tenant.name}
          width={branding.logoWidth}
          height={branding.logoHeight}
          className="max-h-9 w-auto"
        />
      ) : (
        <span className="text-lg font-semibold">{tenant.name}</span>
      )}
      <ThemeToggle />
      <div className="flex min-w-0 flex-1 items-center gap-3 overflow-hidden">
        <Slot name={SLOTS.MainHeader} />
      </div>
      <ActivityMenu />
      <ProfileMenu />
    </header>
  );
}

/** Claro / oscuro, como el interruptor que agrega hoy el plugin en Flex. */
function ThemeToggle() {
  const [mode, setMode] = useThemeMode();
  return (
    <div className="hidden items-center rounded-full bg-white/10 p-0.5 sm:flex" role="group" aria-label="Tema">
      {(["light", "dark"] as const).map((m) => {
        const Icon = m === "light" ? Sun : Moon;
        return (
          <button
            key={m}
            type="button"
            aria-label={m === "light" ? "Tema claro" : "Tema oscuro"}
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
            className={cn("rounded-full p-1.5 opacity-70 transition hover:opacity-100", mode === m && "bg-white/20 opacity-100")}
          >
            <Icon className="size-4" />
          </button>
        );
      })}
    </div>
  );
}
