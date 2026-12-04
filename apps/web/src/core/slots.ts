import type { SlotName } from "@flex-clone/shared";
import type { ComponentType } from "react";

/**
 * Registro de zonas con nombre (ADR 0003). Los módulos agregan componentes a
 * una zona; la zona los muestra ordenados por `sortOrder` y filtrados por `if`.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type SlotComponent = ComponentType<any>;

export interface SlotEntry {
  key: string;
  component: SlotComponent;
  sortOrder: number;
  /** Se muestra solo si devuelve true para las props de la zona. */
  if?: (props: Record<string, unknown>) => boolean;
}

export interface AddOptions {
  key: string;
  sortOrder?: number;
  if?: SlotEntry["if"];
}

export class SlotRegistry {
  private readonly slots = new Map<SlotName, SlotEntry[]>();
  private readonly listeners = new Set<() => void>();

  add(slot: SlotName, component: SlotComponent, options: AddOptions): () => void {
    const current = this.slots.get(slot) ?? [];
    if (current.some((e) => e.key === options.key)) {
      throw new Error(`La zona ${slot} ya tiene un componente con key ${options.key}`);
    }
    const entry: SlotEntry = {
      key: options.key,
      component,
      sortOrder: options.sortOrder ?? 0,
      ...(options.if ? { if: options.if } : {}),
    };
    this.set(slot, [...current, entry].sort((a, b) => a.sortOrder - b.sortOrder));
    return () => this.set(slot, (this.slots.get(slot) ?? []).filter((e) => e !== entry));
  }

  /** Entradas de la zona. La referencia cambia solo cuando la zona cambia. */
  get(slot: SlotName): readonly SlotEntry[] {
    return this.slots.get(slot) ?? EMPTY;
  }

  visible(slot: SlotName, props: Record<string, unknown>): readonly SlotEntry[] {
    return this.get(slot).filter((entry) => !entry.if || entry.if(props));
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private set(slot: SlotName, entries: SlotEntry[]): void {
    this.slots.set(slot, entries);
    for (const listener of this.listeners) listener();
  }
}

const EMPTY: readonly SlotEntry[] = Object.freeze([]);
