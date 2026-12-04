import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import { useActions } from "../core/extensions";
import { cn } from "../lib/utils";
import { useSession } from "../session/SessionProvider";
import type { ActivityInfo } from "../session/workerConnection";
import { formatElapsed } from "../tasks/channels";
import { useNow } from "../tasks/useNow";

export function activityTone(activity: Pick<ActivityInfo, "name" | "available">) {
  if (activity.available) return "bg-status-available";
  if (activity.name.toLowerCase() === "offline") return "bg-status-offline";
  return "bg-status-unavailable";
}

/** Píldora de actividad de Flex: "● Ready | 7:23" (tiempo en la actividad actual). */
export function ActivityMenu() {
  const { worker, activities } = useSession();
  const actions = useActions();
  const now = useNow();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (!worker) {
    return <span className="text-sm opacity-70">Conectando…</span>;
  }

  async function select(activitySid: string) {
    setError(null);
    setPending(true);
    try {
      await actions.invoke("SetActivity", { activitySid });
    } catch (e) {
      setError((e as Error).message || "No se pudo cambiar la actividad.");
    } finally {
      setPending(false);
    }
  }

  const tone = activityTone({ name: worker.activityName, available: worker.available });
  return (
    <div className="flex items-center gap-2">
      {error && (
        <span role="alert" className="hidden max-w-64 truncate text-xs text-red-300 lg:inline" title={error}>
          {error}
        </span>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={pending}
          aria-label={`Cambiar actividad. Actual: ${worker.activityName}`}
          className="flex h-9 items-center gap-2 rounded-md border border-white/80 px-2.5 text-sm hover:bg-white/10 disabled:opacity-60 sm:px-3"
        >
          <span className={cn("size-2.5 shrink-0 rounded-full", tone)} />
          <span className="hidden max-w-32 truncate sm:inline">{worker.activityName}</span>
          {worker.activityChangedAt !== null && (
            <>
              <span className="hidden h-4 w-px bg-white/50 sm:inline-block" />
              <span className="tabular-nums">{formatElapsed(now - worker.activityChangedAt)}</span>
            </>
          )}
          <ChevronDown className="size-4 opacity-80" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Actividad</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {activities.map((activity) => (
            <DropdownMenuItem key={activity.sid} onSelect={() => void select(activity.sid)}>
              <span className={cn("size-2.5 rounded-full", activityTone(activity))} />
              <span className="flex-1">{activity.name}</span>
              {activity.sid === worker.activitySid && <Check />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
