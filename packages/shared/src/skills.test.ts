import { describe, expect, it } from "vitest";
import {
  allowedSkillGroups,
  forbiddenSkillChanges,
  skillNamesOf,
  toggleSkills,
  type AccountSkillCatalog,
  type SkillGroup,
} from "./skills";

const chat: SkillGroup = { label: "Chat GENERAL", skills: [{ name: "in_chat_cll" }] };
const mercado: SkillGroup = { label: "Chat MERCADO", skills: [{ name: "in_chat_mer" }] };
const recargas: SkillGroup = {
  label: "Recargas imposible",
  skills: [
    { name: "out_topup_cub", in_progress: true },
    { name: "out_topup_int", in_progress: true },
  ],
};

const catalog: AccountSkillCatalog = {
  cll: { default: [chat], mercado: [mercado, chat], recargas: [recargas] },
  hc: { hc: [mercado] },
};

describe("allowedSkillGroups", () => {
  it("un agente ve solo los grupos de sus teams, sin repetir por label", () => {
    const groups = allowedSkillGroups(catalog, {
      company: "cll",
      teams: ["mercado", "default"],
      roles: ["agent"],
    });
    expect(groups.map((g) => g.label)).toEqual(["Chat MERCADO", "Chat GENERAL"]);
  });

  it("un agente sin teams recibe el grupo default", () => {
    const groups = allowedSkillGroups(catalog, { company: "cll", teams: [], roles: ["agent"] });
    expect(groups).toEqual([chat]);
  });

  it("un supervisor sin teams ve todos los teams de su company", () => {
    const groups = allowedSkillGroups(catalog, {
      company: "cll",
      teams: [],
      roles: ["supervisor"],
    });
    expect(groups.map((g) => g.label)).toEqual([
      "Chat GENERAL",
      "Chat MERCADO",
      "Recargas imposible",
    ]);
  });

  it("una company que no está en el catálogo no tiene skills", () => {
    expect(allowedSkillGroups(catalog, { company: "xx", teams: [], roles: ["admin"] })).toEqual(
      [],
    );
  });
});

describe("skillNamesOf", () => {
  it("incluye las variantes En Proceso", () => {
    expect([...skillNamesOf([recargas])]).toEqual([
      "out_topup_cub",
      "out_topup_cub_in_progress",
      "out_topup_int",
      "out_topup_int_in_progress",
    ]);
  });
});

describe("toggleSkills", () => {
  it("marcar agrega sin duplicar", () => {
    expect(toggleSkills(["in_chat_cll"], [chat], ["in_chat_cll", "x"], true)).toEqual([
      "in_chat_cll",
      "x",
    ]);
  });

  it("desmarcar quita las skills de la casilla y conserva las demás", () => {
    expect(toggleSkills(["in_chat_cll", "otra"], [chat], ["in_chat_cll"], false)).toEqual([
      "otra",
    ]);
  });

  it("desmarcar una casilla que comparte skills con otra completa la desmarca entera", () => {
    const shared: SkillGroup = { label: "Mixto", skills: [{ name: "a" }, { name: "b" }] };
    const onlyA: SkillGroup = { label: "Solo A", skills: [{ name: "a" }] };
    expect(toggleSkills(["a", "b", "c"], [shared, onlyA], ["a"], false)).toEqual(["c"]);
  });
});

describe("forbiddenSkillChanges", () => {
  const allowed = new Set(["in_chat_cll", "in_chat_mer"]);

  it("permite cambiar skills del catálogo", () => {
    expect(forbiddenSkillChanges(["in_chat_cll"], ["in_chat_mer"], allowed)).toEqual([]);
  });

  it("permite conservar skills fuera del catálogo", () => {
    expect(forbiddenSkillChanges(["campaign_x"], ["campaign_x", "in_chat_cll"], allowed)).toEqual(
      [],
    );
  });

  it("rechaza agregar o quitar skills fuera del catálogo", () => {
    expect(forbiddenSkillChanges(["campaign_x"], ["admin_only"], allowed)).toEqual([
      "admin_only",
      "campaign_x",
    ]);
  });
});
