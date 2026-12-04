import { API_CSRF_HEADER, API_CSRF_VALUE, type ApiErrorBody } from "@flex-clone/shared";

export class BffError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export interface BffClient {
  get<T>(path: string): Promise<T>;
  post<T>(path: string, body?: unknown): Promise<T>;
  put<T>(path: string, body?: unknown): Promise<T>;
}

/** Adonde ir para iniciar sesión (lo maneja el BFF, como en customer-360). */
export const LOGIN_PATH = "/auth/login";
export const LOGOUT_PATH = "/auth/logout";

/**
 * Cliente del BFF. Web y BFF comparten dominio (ADR 0012): la cookie de sesión
 * viaja sola. Si la sesión no existe o expiró, se llama a `onUnauthenticated`
 * (por defecto, ir al login).
 */
export function createBffClient(
  options: {
    baseUrl?: string;
    fetchFn?: typeof fetch;
    onUnauthenticated?: () => void;
  } = {},
): BffClient {
  const baseUrl = (options.baseUrl ?? "").replace(/\/$/, "");
  const fetchFn = options.fetchFn ?? ((...args) => fetch(...args));
  const onUnauthenticated =
    options.onUnauthenticated ??
    (() => {
      // Volver a la misma página después del login (por ejemplo /panel-v2).
      const returnTo = window.location.pathname + window.location.search;
      window.location.assign(`${LOGIN_PATH}?returnTo=${encodeURIComponent(returnTo)}`);
    });

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    let response: Response;
    try {
      response = await fetchFn(`${baseUrl}${path}`, {
        method,
        credentials: "same-origin",
        headers: {
          [API_CSRF_HEADER]: API_CSRF_VALUE,
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      throw new BffError(0, "network", "No hay conexión con el servidor.");
    }

    const data = (await response.json().catch(() => null)) as unknown;
    if (!response.ok) {
      const error = (data ?? {}) as Partial<ApiErrorBody>;
      if (response.status === 401) onUnauthenticated();
      throw new BffError(
        response.status,
        error.error ?? "http_error",
        error.message ?? `Error del servidor (HTTP ${response.status}).`,
        error.details,
      );
    }
    return data as T;
  }

  return {
    get: (path) => request("GET", path),
    post: (path, body) => request("POST", path, body),
    put: (path, body) => request("PUT", path, body),
  };
}
