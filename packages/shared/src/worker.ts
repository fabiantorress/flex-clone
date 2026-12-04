/**
 * Atributos de un worker de TaskRouter con la forma que usa Flex hoy.
 * Son un contrato compartido con Flex, los serverless y los Lambdas (ADR 0010):
 * los campos desconocidos se conservan siempre.
 */
export interface WorkerAttributes {
  contact_uri?: string;
  email?: string;
  full_name?: string;
  image_url?: string;
  roles?: string[];
  company?: string;
  team?: string[];
  public_identity?: string;
  /** Qué app usa el agente durante la convivencia con Flex (ADR 0008). */
  desktop?: Desktop;
  routing?: {
    skills?: string[];
    levels?: Record<string, number>;
  };
  [key: string]: unknown;
}

export type Desktop = "flex" | "clone";
