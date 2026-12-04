/**
 * Cuando el agente acepta una tarea de voz, TaskRouter llama a su navegador
 * (`client:<identity>`) para meterlo en la conferencia. Esa llamada entrante se
 * contesta sola si corresponde a una tarea que el agente acaba de aceptar,
 * igual que en Flex. Una llamada entrante que nadie esperaba se rechaza.
 */
export const EXPECTATION_TTL_MS = 30_000;

export class CallExpectations {
  private readonly pending: { taskSid: string; until: number }[] = [];

  constructor(private readonly now: () => number = Date.now) {}

  expect(taskSid: string): void {
    this.prune();
    this.pending.push({ taskSid, until: this.now() + EXPECTATION_TTL_MS });
  }

  /** La tarea a la que pertenece una llamada entrante, si se la esperaba. La consume. */
  claim(): string | null {
    this.prune();
    return this.pending.shift()?.taskSid ?? null;
  }

  cancel(taskSid: string): void {
    const index = this.pending.findIndex((e) => e.taskSid === taskSid);
    if (index >= 0) this.pending.splice(index, 1);
  }

  private prune(): void {
    const now = this.now();
    for (let i = this.pending.length - 1; i >= 0; i--) {
      if (this.pending[i]!.until <= now) this.pending.splice(i, 1);
    }
  }
}
