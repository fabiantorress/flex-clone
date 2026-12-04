import {
  groupCheckboxes,
  isChecked,
  toggleSkills,
  type SkillGroup,
  type SkillsResponse,
} from "@flex-clone/shared";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Search, X } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { Button } from "../../components/ui/button";
import { Checkbox } from "../../components/ui/checkbox";
import { Input } from "../../components/ui/input";
import { useActions } from "../../core/extensions";
import { useSession } from "../../session/SessionProvider";

/**
 * "Canales y Tareas": el agente activa o desactiva sus propias skills para
 * tomar otro tipo de tareas. Portado del `SkillManager` de `callcentrever2`;
 * el guardado pasa por el BFF, que valida contra el catálogo permitido.
 */
export function SkillManager() {
  const { bff, worker } = useSession();
  const actions = useActions();
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const serverSkills = useMemo(() => worker?.attributes.routing?.skills ?? [], [worker]);
  // Copia local para que la casilla responda al instante; se resincroniza con
  // cada cambio de atributos que llega por TaskRouter (también los de un supervisor).
  const [skills, setSkills] = useState<string[]>(serverSkills);
  useEffect(() => setSkills(serverSkills), [serverSkills]);

  const query = useQuery({
    queryKey: ["skills"],
    queryFn: () => bff.get<SkillsResponse>("/api/skills"),
    refetchOnWindowFocus: false,
  });

  const groups = useMemo(
    () =>
      [...(query.data?.groups ?? [])]
        .filter((g) => g.label.toLowerCase().includes(search.toLowerCase()))
        .sort((a, b) => a.label.localeCompare(b.label, "es", { sensitivity: "base" })),
    [query.data, search],
  );

  async function change(toggled: string[], checked: boolean) {
    const next = toggleSkills(skills, query.data?.groups ?? [], toggled, checked);
    const previous = skills;
    setSkills(next);
    setError(null);
    try {
      await actions.invoke("UpdateSkills", { skills: next });
    } catch (e) {
      setSkills(previous);
      setError((e as Error).message || "No se pudieron guardar las skills.");
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl p-8">
      <h2 className="mb-6 text-center text-xl font-semibold text-primary">Canales y Tareas</h2>

      {query.isLoading && (
        <div className="flex justify-center py-8">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {query.isError && (
        <p role="alert" className="text-center text-sm text-destructive">
          No se pudieron cargar las skills. {(query.error as Error).message}
        </p>
      )}

      {query.isSuccess && (
        <>
          <div className="relative mb-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar"
              className="pl-9 pr-9"
              aria-label="Buscar skills"
            />
            {search && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-0 top-0"
                onClick={() => setSearch("")}
                aria-label="Limpiar búsqueda"
              >
                <X />
              </Button>
            )}
          </div>

          {error && (
            <p role="alert" className="mb-3 text-sm text-destructive">
              {error}
            </p>
          )}

          <ul className="flex flex-col gap-2">
            {groups.map((group) => (
              <SkillRow key={group.label} group={group} skills={skills} onChange={change} />
            ))}
            {groups.length === 0 && (
              <li className="text-center text-sm text-muted-foreground">No hay skills para mostrar.</li>
            )}
          </ul>
        </>
      )}
    </div>
  );
}

function SkillRow({
  group,
  skills,
  onChange,
}: {
  group: SkillGroup;
  skills: string[];
  onChange: (toggled: string[], checked: boolean) => void;
}) {
  const id = useId();
  const { main, inProgress } = groupCheckboxes(group);
  return (
    <li className="flex items-center gap-6 rounded-md border bg-card px-4 py-2.5">
      <label htmlFor={`${id}-main`} className="flex flex-1 cursor-pointer items-center gap-3 text-sm">
        <Checkbox
          id={`${id}-main`}
          checked={isChecked(skills, main)}
          onCheckedChange={(checked) => onChange(main, checked === true)}
        />
        {group.label}
      </label>
      {inProgress.length > 0 && (
        <label htmlFor={`${id}-progress`} className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox
            id={`${id}-progress`}
            checked={isChecked(skills, inProgress)}
            onCheckedChange={(checked) => onChange(inProgress, checked === true)}
          />
          En Proceso
        </label>
      )}
    </li>
  );
}
