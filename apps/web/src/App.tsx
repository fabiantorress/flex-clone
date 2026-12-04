import type { InstanceConfig } from "@flex-clone/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { createBffClient, LOGOUT_PATH } from "./bff/client";
import { ConfigProvider } from "./config/config";
import { ExtensionsProvider, useExtensions, type Extensions } from "./core/extensions";
import { AppShell } from "./layout/AppShell";
import { SessionProvider } from "./session/SessionProvider";
import { TasksProvider } from "./tasks/TasksProvider";

/**
 * El login lo maneja el BFF en el mismo dominio, como en customer-360
 * (ADR 0012): si no hay sesión, el BFF responde 401 y el cliente va a
 * /auth/login, que redirige a Auth0.
 */
export function App({ config, extensions }: { config: InstanceConfig; extensions: Extensions }) {
  const [queryClient] = useState(() => new QueryClient());
  const [bff] = useState(() => createBffClient());
  return (
    <ConfigProvider value={config}>
      <QueryClientProvider client={queryClient}>
        <ExtensionsProvider value={extensions}>
          <SessionProvider bff={bff} onLoggedOut={goToLogout}>
            <TasksProvider>
              <Backgrounds />
              <AppShell />
            </TasksProvider>
          </SessionProvider>
        </ExtensionsProvider>
      </QueryClientProvider>
    </ConfigProvider>
  );
}

function goToLogout() {
  window.location.assign(LOGOUT_PATH);
}

/** Componentes de fondo de los módulos (por ejemplo, el heartbeat). */
function Backgrounds() {
  const { modules } = useExtensions();
  return modules.flatMap((module) =>
    (module.background ?? []).map((Background, i) => (
      <Fragment key={`${module.name}.${i}`}>
        <Background />
      </Fragment>
    )),
  );
}
