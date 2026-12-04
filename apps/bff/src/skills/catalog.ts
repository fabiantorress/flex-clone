import { readFile } from "node:fs/promises";
import type { AccountSkillCatalog } from "@flex-clone/shared";
import type { SkillCatalogSource } from "../ports";

/**
 * Catálogo de skills de `company-v3.json`, que está indexado por AccountSid.
 * Mientras Flex siga vivo, la fuente es el mismo asset público de
 * `global-services`, para no mantener dos copias. Acepta una URL http(s) o una
 * ruta local (desarrollo).
 */
export class RemoteSkillCatalog implements SkillCatalogSource {
  private cached: { value: AccountSkillCatalog; expiresAt: number } | undefined;

  constructor(
    private readonly source: string,
    private readonly accountSid: string,
    private readonly ttlMs = 5 * 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  async get(): Promise<AccountSkillCatalog> {
    if (this.cached && this.cached.expiresAt > this.now()) {
      return this.cached.value;
    }
    const all = (await this.load()) as Record<string, AccountSkillCatalog>;
    const value = all[this.accountSid];
    if (!value) {
      throw new Error(`El catálogo de skills no tiene la cuenta ${this.accountSid}`);
    }
    this.cached = { value, expiresAt: this.now() + this.ttlMs };
    return value;
  }

  private async load(): Promise<unknown> {
    if (/^https?:\/\//.test(this.source)) {
      const response = await fetch(this.source);
      if (!response.ok) {
        throw new Error(`No se pudo leer el catálogo de skills (${response.status})`);
      }
      return response.json();
    }
    return JSON.parse(await readFile(this.source, "utf8"));
  }
}
