import { isSupervisorOrAdmin } from "@flex-clone/shared";
import { useSession } from "../../../session/SessionProvider";

/** Prototipo: las herramientas fuera del panel de la tarea, en su propia vista y según el rol. */
const GROUPS: { title: string; items: string[]; supervisorOnly?: boolean }[] = [
  {
    title: "Configuración y gestión",
    supervisorOnly: true,
    items: [
      "Call Balancer",
      "Plantillas",
      "Mensajes de bienvenida",
      "Clientes vetados",
      "Usuarios (Auth0)",
      "Creación de tareas (CSV)",
      "Audios del IVR",
      "Niveles de alerta por cliente",
    ],
  },
  { title: "Acceso e información", items: ["Búsqueda de archivos", "Transcripción de chats", "Grabaciones de llamadas"] },
  { title: "Comunicación con clientes", items: ["Incidencia en remesas"] },
];

export function ToolsView() {
  const { person } = useSession();
  const canSeeAll = isSupervisorOrAdmin(person.roles);
  return (
    <div className="h-full overflow-auto p-6">
      <h2 className="mb-1 text-xl font-semibold">Herramientas</h2>
      <p className="mb-6 text-sm text-muted-foreground">
        Prototipo: las herramientas que hoy están en la pestaña Tools de cada tarea, reunidas en un solo lugar.
      </p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {GROUPS.filter((g) => !g.supervisorOnly || canSeeAll).map((g) => (
          <section key={g.title} className="rounded-lg border border-border bg-card p-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">{g.title}</h3>
            <ul className="space-y-1">
              {g.items.map((item) => (
                <li key={item}>
                  <button type="button" className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-accent">
                    {item}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
