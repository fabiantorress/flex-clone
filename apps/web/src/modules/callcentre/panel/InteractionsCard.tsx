import type { InteractionsResponse } from "@flex-clone/shared";
import { useQuery } from "@tanstack/react-query";
import { HelpCircle, Loader2, MessageCircle, Phone, User } from "lucide-react";
import { useSession } from "../../../session/SessionProvider";
import type { TaskView } from "../../../session/workerConnection";

const FOUND_BY_ICON = { userId: User, call: Phone, random: MessageCircle } as const;

/** Tarjeta "Últimas interacciones" del Overview (componente Interactions del plugin). */
export function InteractionsCard({ task }: { task: TaskView }) {
  const { bff } = useSession();
  const query = useQuery({
    queryKey: ["interactions", task.taskSid],
    queryFn: () => bff.post<InteractionsResponse>(`/api/tasks/${task.taskSid}/interactions`),
    enabled: task.status !== "pending",
    refetchOnWindowFocus: false,
    retry: 1,
  });

  if (query.data && !query.data.hasClient) return null;

  return (
    <section className="rounded-lg border border-border bg-background p-6">
      {query.isLoading && <Loader2 className="size-5 animate-spin text-muted-foreground" />}
      {query.isError && <p className="text-sm text-muted-foreground">No se pudieron obtener las últimas interacciones.</p>}
      {query.data?.hasClient &&
        (query.data.interactions.length === 0 ? (
          <p className="text-sm">No existen interacciones previas con el cliente</p>
        ) : (
          <div>
            <p className="mb-3 text-lg font-light text-link">Últimas interacciones</p>
            <div className="flex gap-4 overflow-x-auto pb-2">
              {query.data.interactions.map(({ interaction, foundBy }, i) => {
                const Icon = FOUND_BY_ICON[foundBy as keyof typeof FOUND_BY_ICON] ?? HelpCircle;
                return (
                  <article key={i} className="w-80 shrink-0 rounded-md border border-border bg-card">
                    <header className="border-b border-border p-4">
                      <p className="font-semibold text-link">{String(interaction.agent || "Sin agente")}</p>
                      <p className="text-sm text-link/80">{String(interaction.interaction_timestamp ?? "")}</p>
                      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <Icon className="size-3" /> {foundBy}
                      </p>
                    </header>
                    <ul className="grid grid-cols-2 gap-x-4 gap-y-2 p-4 text-xs">
                      {Object.entries(interaction)
                        .filter(([key]) => key !== "id")
                        .map(([key, value]) => (
                          <li key={key} className="min-w-0">
                            <p className="font-bold">{key}</p>
                            <p className="truncate pl-2 text-link" title={String(value ?? "")}>
                              {String(value ?? "") || " "}
                            </p>
                          </li>
                        ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          </div>
        ))}
    </section>
  );
}
