/**
 * Bus de acciones al estilo de Flex (ADR 0003). Cada acción tiene una
 * implementación; los módulos pueden:
 * - escuchar `before` (pueden modificar el payload o cancelar con `abort()`),
 * - escuchar `after` (corre solo si la acción terminó bien),
 * - reemplazarla, recibiendo la implementación original para delegar.
 */

export type ActionImpl<P> = (payload: P) => Promise<void> | void;
export type BeforeListener<P> = (payload: P, abort: () => void) => Promise<void> | void;
export type AfterListener<P> = (payload: P) => Promise<void> | void;
export type Replacement<P> = (payload: P, original: ActionImpl<P>) => Promise<void> | void;

type Unsubscribe = () => void;

/* eslint-disable @typescript-eslint/no-explicit-any -- el mapa guarda acciones de payloads distintos; los métodos públicos están tipados */
interface Entry {
  impl?: ActionImpl<any>;
  replacements: Replacement<any>[];
  before: BeforeListener<any>[];
  after: AfterListener<any>[];
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export class ActionBus<Payloads extends { [K in keyof Payloads]: object }> {
  private readonly entries = new Map<keyof Payloads, Entry>();

  private entry(name: keyof Payloads): Entry {
    let entry = this.entries.get(name);
    if (!entry) {
      entry = { replacements: [], before: [], after: [] };
      this.entries.set(name, entry);
    }
    return entry;
  }

  /** Registra la implementación base. Solo puede haber una a la vez. */
  register<K extends keyof Payloads>(name: K, impl: ActionImpl<Payloads[K]>): Unsubscribe {
    const entry = this.entry(name);
    if (entry.impl) throw new Error(`La acción ${String(name)} ya tiene implementación`);
    entry.impl = impl;
    return () => {
      if (entry.impl === impl) entry.impl = undefined;
    };
  }

  /** Reemplaza la acción. El último reemplazo envuelve a los anteriores. */
  replace<K extends keyof Payloads>(name: K, replacement: Replacement<Payloads[K]>): Unsubscribe {
    return this.add(this.entry(name).replacements, replacement);
  }

  addListener<K extends keyof Payloads>(
    phase: "before",
    name: K,
    listener: BeforeListener<Payloads[K]>,
  ): Unsubscribe;
  addListener<K extends keyof Payloads>(
    phase: "after",
    name: K,
    listener: AfterListener<Payloads[K]>,
  ): Unsubscribe;
  addListener<K extends keyof Payloads>(
    phase: "before" | "after",
    name: K,
    listener: BeforeListener<Payloads[K]> | AfterListener<Payloads[K]>,
  ): Unsubscribe {
    const entry = this.entry(name);
    return this.add(entry[phase] as unknown[], listener);
  }

  isRegistered(name: keyof Payloads): boolean {
    return Boolean(this.entries.get(name)?.impl);
  }

  /**
   * Ejecuta la acción. Devuelve `false` si un listener `before` la canceló.
   * Los errores de la implementación se propagan y los `after` no corren.
   */
  async invoke<K extends keyof Payloads>(name: K, payload: Payloads[K]): Promise<boolean> {
    const entry = this.entries.get(name);
    if (!entry?.impl) throw new Error(`La acción ${String(name)} no está registrada`);

    let aborted = false;
    const abort = () => {
      aborted = true;
    };
    for (const listener of [...entry.before] as BeforeListener<Payloads[K]>[]) {
      await listener(payload, abort);
      if (aborted) return false;
    }

    let run = entry.impl as ActionImpl<Payloads[K]>;
    for (const replacement of entry.replacements as Replacement<Payloads[K]>[]) {
      const inner = run;
      run = (p) => replacement(p, inner);
    }
    await run(payload);

    for (const listener of [...entry.after] as AfterListener<Payloads[K]>[]) {
      await listener(payload);
    }
    return true;
  }

  private add<T>(list: T[], item: T): Unsubscribe {
    list.push(item);
    return () => {
      const index = list.indexOf(item);
      if (index >= 0) list.splice(index, 1);
    };
  }
}
