export interface HttpRequest {
  method: string;
  path: string;
  /** Nombres en minúsculas. */
  headers: Record<string, string | undefined>;
  /** Parámetros de la query string. */
  query?: Record<string, string | undefined>;
  body?: string;
}

export interface HttpResponse {
  status: number;
  headers: Record<string, string>;
  /** Cada elemento es un `Set-Cookie` completo. */
  cookies?: string[];
  body: string;
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}
