import type { InteractionHistory } from "../ports";
import { NUMBER_OF_INTERACTIONS, parseInteractions, type InteractionQuery, type InteractionRecord } from "./interactions";

/** Lambda de historial de interacciones (URL_INTERACTION_PULL + AWS_API_KEY). */
export class AwsInteractionHistory implements InteractionHistory {
  constructor(
    private readonly url: string,
    private readonly apiKey: string,
  ) {}

  async pull(query: InteractionQuery): Promise<InteractionRecord[]> {
    const response = await fetch(this.url, {
      method: "POST",
      headers: { "x-api-key": this.apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ ...query, numberOfInteractions: NUMBER_OF_INTERACTIONS }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`El servicio de interacciones respondió HTTP ${response.status}`);
    return parseInteractions(await response.json());
  }
}
