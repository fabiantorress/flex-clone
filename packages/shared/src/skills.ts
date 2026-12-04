/**
 * Catálogo de skills ("Canales y Tareas"). Portado de `global-services`
 * `skills/pull-skill-v3` y del `SkillManager` de `callcentrever2`.
 */

export interface CatalogSkill {
  name: string;
  /** La skill tiene variante "En Proceso" (`<name>_in_progress`). */
  in_progress?: boolean;
}

export interface SkillGroup {
  label: string;
  skills: CatalogSkill[];
}

/** company → team → grupos. Es el contenido de `company-v3.json` para una cuenta. */
export type AccountSkillCatalog = Record<string, Record<string, SkillGroup[]>>;

export interface SkillScope {
  company: string;
  teams: readonly string[];
  roles: readonly string[];
}

export const IN_PROGRESS_SUFFIX = "_in_progress";

/**
 * Grupos de skills que una persona puede activarse. Supervisores y admins ven
 * todos los teams de su company si no tienen ninguno asignado; los agentes,
 * solo los de sus teams. Si no queda nada, se usa el grupo "default".
 */
export function allowedSkillGroups(catalog: AccountSkillCatalog, scope: SkillScope): SkillGroup[] {
  const byTeam = catalog[scope.company];
  if (!byTeam) return [];

  const isAdminOrSupervisor = scope.roles.includes("admin") || scope.roles.includes("supervisor");
  const teams =
    isAdminOrSupervisor && scope.teams.length === 0 ? Object.keys(byTeam) : scope.teams;

  const groups: SkillGroup[] = [];
  const seen = new Set<string>();
  for (const team of teams) {
    for (const group of byTeam[team] ?? []) {
      if (group?.label && !seen.has(group.label)) {
        seen.add(group.label);
        groups.push(group);
      }
    }
  }

  if (groups.length === 0 && Array.isArray(byTeam["default"])) {
    return [...byTeam["default"]];
  }
  return groups;
}

/** Nombres de skill (incluidas las variantes "En Proceso") que cubren esos grupos. */
export function skillNamesOf(groups: readonly SkillGroup[]): Set<string> {
  const names = new Set<string>();
  for (const group of groups) {
    for (const skill of group.skills ?? []) {
      names.add(skill.name);
      if (skill.in_progress) names.add(`${skill.name}${IN_PROGRESS_SUFFIX}`);
    }
  }
  return names;
}

/** Las skills que activa o desactiva cada casilla de un grupo. */
export function groupCheckboxes(group: SkillGroup): { main: string[]; inProgress: string[] } {
  const skills = group.skills ?? [];
  return {
    main: skills.map((s) => s.name),
    inProgress: skills.filter((s) => s.in_progress).map((s) => `${s.name}${IN_PROGRESS_SUFFIX}`),
  };
}

export function isChecked(current: readonly string[], skills: readonly string[]): boolean {
  return skills.every((skill) => current.includes(skill));
}

/**
 * Nuevo conjunto de skills al marcar o desmarcar una casilla. Igual que en
 * `callcentrever2`: al desmarcar, si eso deja a medias otra casilla que estaba
 * completa (porque comparten skills), esa casilla también se desmarca entera.
 */
export function toggleSkills(
  current: readonly string[],
  groups: readonly SkillGroup[],
  toggled: readonly string[],
  checked: boolean,
): string[] {
  if (checked) {
    return [...new Set([...current, ...toggled])];
  }

  const checkboxes = groups.flatMap((group) => {
    const { main, inProgress } = groupCheckboxes(group);
    return inProgress.length > 0 ? [main, inProgress] : [main];
  });
  const initiallyComplete = checkboxes.filter(
    (skills) => skills.length > 0 && isChecked(current, skills),
  );

  const toRemove = new Set(toggled);
  let changed = true;
  while (changed) {
    changed = false;
    for (const skills of initiallyComplete) {
      const losesOne = skills.some((s) => toRemove.has(s));
      const keepsOne = skills.some((s) => !toRemove.has(s));
      if (losesOne && keepsOne) {
        for (const s of skills) {
          if (!toRemove.has(s)) {
            toRemove.add(s);
            changed = true;
          }
        }
      }
    }
  }
  return current.filter((skill) => !toRemove.has(skill));
}

/**
 * Valida que un agente solo cambie skills de su catálogo permitido. Las skills
 * que tiene fuera del catálogo (puestas por un supervisor, por ejemplo) deben
 * quedar como están. Devuelve las skills no permitidas que intentó cambiar.
 */
export function forbiddenSkillChanges(
  current: readonly string[],
  requested: readonly string[],
  allowed: ReadonlySet<string>,
): string[] {
  const before = new Set(current);
  const after = new Set(requested);
  const changed = [
    ...[...after].filter((s) => !before.has(s)),
    ...[...before].filter((s) => !after.has(s)),
  ];
  return changed.filter((s) => !allowed.has(s));
}
