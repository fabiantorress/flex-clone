import type { WorkerRecord } from "../ports";

/**
 * Identity con el formato del SSO de Flex: cada carácter que no sea letra o
 * dígito ASCII se escribe como `_` seguido de su byte UTF-8 en hexadecimal
 * (`juan.perez@acuba.com` → `juan_2Eperez_40acuba_2Ecom`).
 *
 * Solo se usa para workers nuevos. Hay que confirmarlo contra un worker real
 * de ACuba-dev antes de crear workers en prod (docs/plan/M1.md).
 */
export function flexIdentity(email: string): string {
  let out = "";
  for (const char of email) {
    if (/^[A-Za-z0-9]$/.test(char)) {
      out += char;
      continue;
    }
    for (const byte of new TextEncoder().encode(char)) {
      out += `_${byte.toString(16).toUpperCase().padStart(2, "0")}`;
    }
  }
  return out;
}

/** Identity de un worker existente: la de su `contact_uri` o, si no tiene, su nombre. */
export function identityOf(worker: WorkerRecord): string {
  const uri = worker.attributes.contact_uri;
  if (typeof uri === "string" && uri.startsWith("client:")) {
    return uri.slice("client:".length);
  }
  return worker.friendlyName;
}
