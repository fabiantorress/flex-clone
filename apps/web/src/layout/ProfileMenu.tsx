import { ChevronDown, LogOut } from "lucide-react";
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
import { initials } from "../lib/utils";
import { useSession } from "../session/SessionProvider";

export function ProfileMenu() {
  const { person } = useSession();
  const actions = useActions();
  const [error, setError] = useState<string | null>(null);

  async function logout() {
    setError(null);
    try {
      await actions.invoke("Logout", {});
    } catch (e) {
      setError((e as Error).message || "No se pudo cerrar la sesión.");
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${person.name}. Opciones y cerrar sesión`}
        className="flex items-center gap-1 rounded-full hover:opacity-90"
      >
        <span className="flex size-9 items-center justify-center rounded-full bg-white/85 text-sm font-semibold text-header">
          {initials(person.name)}
        </span>
        <ChevronDown className="hidden size-4 opacity-80 sm:block" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <p className="font-semibold">{person.name}</p>
          <p className="truncate text-xs text-muted-foreground">{person.email}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {person.roles.join(", ")}
            {person.company ? ` · ${person.company}` : ""}
          </p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {error && <p className="px-2 py-1 text-xs text-destructive">{error}</p>}
        <DropdownMenuItem onSelect={() => void logout()}>
          <LogOut />
          Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
