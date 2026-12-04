import {
  allowedSkillGroups,
  API_CSRF_HEADER,
  API_CSRF_VALUE,
  forbiddenSkillChanges,
  sessionClaimsSchema,
  skillNamesOf,
  type ConferenceSyncResponse,
  type EndChatResponse,
  type EndSessionResponse,
  type JoinChatResponse,
  type HoldResponse,
  type InteractionsResponse,
  type HeartbeatRequest,
  type SessionClaims,
  type SessionResponse,
  type SkillsResponse,
  type TokensResponse,
  type UpdateSkillsResponse,
} from "@flex-clone/shared";
import { z } from "zod";
import { clearCookie, parseCookies, serializeCookie } from "./auth/cookies";
import { buildInteractionQuery } from "./callcentre/interactions";
import { toSessionClaims } from "./auth/profile";
import type { SessionCodec } from "./auth/sessionCodec";
import { buildHeartbeatData } from "./heartbeat/heartbeat";
import { HttpError, type HttpRequest, type HttpResponse } from "./http/types";
import {
  conversationSidOf,
  customerCallSid,
  identifyParticipants,
  withConference,
} from "./voice/conference";
import type {
  ConferenceGateway,
  ConnectionMap,
  ConversationsGateway,
  IdentityProvider,
  InteractionHistory,
  SkillCatalogSource,
  TaskRouterGateway,
  TokenIssuer,
  UserDirectory,
} from "./ports";
import { identityOf } from "./worker/identity";
import { pickWorker, syncWorker } from "./worker/sync";

export interface AppDeps {
  sessions: SessionCodec;
  identity: IdentityProvider;
  directory: UserDirectory;
  taskRouter: TaskRouterGateway;
  tokens: TokenIssuer;
  connectionMap: ConnectionMap;
  skillCatalog: SkillCatalogSource;
  conferences: ConferenceGateway;
  conversations: ConversationsGateway;
  /** null si no está configurado (URL_INTERACTION_PULL / AWS_API_KEY). */
  interactions: InteractionHistory | null;
  settings: {
    /** URL pública de la app (web y BFF comparten dominio). APP_BASE_URL, como en customer-360. */
    appBaseUrl: string;
    /** Company que se usa si la persona no tiene una en Auth0 (`WORKERCOMPANY` en el plugin). */
    defaultCompany: string;
    offlineActivityName: string;
    sessionTtlSeconds: number;
  };
  now?: () => Date;
}

export const SESSION_COOKIE = "fc_session";
export const LOGIN_COOKIE = "fc_login";
const LOGIN_TTL_MS = 10 * 60_000;
const WORKER_CACHE_MS = 10 * 60_000;

interface WorkerRef {
  sid: string;
  identity: string;
}

interface LoginTransaction {
  state: string;
  nonce: string;
  verifier: string;
  /** Página de la app a la que volver después del login. */
  returnTo: string;
}

/**
 * Solo rutas internas de la app (`/algo`), para que nadie pueda usar el login
 * como redirección a otro sitio (`//otro.com`, `https://…`).
 */
export function safeReturnTo(value: string | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  if (value.startsWith("/auth/") || value.startsWith("/api/")) return "/";
  return value;
}

interface ApiContext {
  claims: SessionClaims;
  sessionExp: number;
  body: unknown;
  cookies: string[];
  /** Parámetros de la ruta, por ejemplo `taskSid` en `/api/tasks/:taskSid/hold`. */
  params: Record<string, string>;
}

type ApiRoute = (ctx: ApiContext) => Promise<unknown>;
type PageRoute = (req: HttpRequest) => Promise<HttpResponse>;

const updateSkillsSchema = z.object({ skills: z.array(z.string().min(1)).max(500) });
const conferenceSyncSchema = z.object({ workerCallSid: z.string().regex(/^CA[0-9a-f]{32}$/) });
const holdSchema = z.object({ hold: z.boolean() });

/** Rutas con parámetros: `/api/tasks/<TaskSid>/<acción>`. */
const TASK_ROUTE = /^\/api\/tasks\/(WT[0-9a-f]{32})\/([a-z-]+)$/;

export function createApp(deps: AppDeps): (req: HttpRequest) => Promise<HttpResponse> {
  const now = deps.now ?? (() => new Date());
  const { appBaseUrl } = deps.settings;
  const secure = appBaseUrl.startsWith("https://");
  const callbackUrl = `${appBaseUrl}/auth/callback`;
  const workerCache = new Map<string, WorkerRef & { expiresAt: number }>();

  function remember(sub: string, ref: WorkerRef): void {
    workerCache.set(sub, { ...ref, expiresAt: now().getTime() + WORKER_CACHE_MS });
  }

  /** Worker de la persona: de la caché o buscándolo por email. */
  async function workerOf(claims: SessionClaims): Promise<WorkerRef> {
    const cached = workerCache.get(claims.sub);
    if (cached && cached.expiresAt > now().getTime()) return cached;

    const worker = pickWorker(await deps.taskRouter.findWorkersByEmail(claims.email), claims.email);
    if (!worker) {
      throw new HttpError(409, "no_session", "No hay un worker para esta persona. Recarga la página.");
    }
    const ref = { sid: worker.sid, identity: identityOf(worker) };
    remember(claims.sub, ref);
    return ref;
  }

  function issueTokens(worker: WorkerRef): TokensResponse {
    return {
      taskRouter: deps.tokens.taskRouterToken(worker),
      voice: deps.tokens.voiceToken(worker),
      conversations: deps.tokens.conversationsToken(worker),
      ttlSeconds: deps.tokens.ttlSeconds,
    };
  }

  /** Solo el agente que tiene la tarea aceptada (o en cierre) puede operar sobre ella. */
  async function assignedTask(claims: SessionClaims, taskSid: string) {
    const worker = await workerOf(claims);
    const statuses = await deps.taskRouter.reservationStatuses(taskSid, worker.sid);
    if (!statuses.some((s) => s === "accepted" || s === "wrapping")) {
      throw new HttpError(403, "not_your_task", "Esa tarea no está asignada a ti.");
    }
    return deps.taskRouter.getTask(taskSid);
  }

  async function activeConference(taskSid: string) {
    const conference = await deps.conferences.findActive(taskSid);
    if (!conference) throw new HttpError(409, "no_conference", "La llamada de la tarea no está activa.");
    return conference;
  }

  async function allowedGroups(claims: SessionClaims) {
    return allowedSkillGroups(await deps.skillCatalog.get(), {
      company: claims.company ?? deps.settings.defaultCompany,
      teams: claims.team,
      roles: claims.roles,
    });
  }

  async function sessionCookie(claims: SessionClaims, expiresAt: Date): Promise<string> {
    const value = await deps.sessions.seal({ ...claims }, expiresAt);
    return serializeCookie(SESSION_COOKIE, value, {
      maxAgeSeconds: (expiresAt.getTime() - now().getTime()) / 1000,
      secure,
    });
  }

  // ---------- Login (páginas, sin JSON) ----------

  const pages: Record<string, PageRoute> = {
    "GET /auth/login": async (req) => {
      const login = deps.identity.newLoginRequest(callbackUrl);
      const transaction: LoginTransaction = {
        state: login.state,
        nonce: login.nonce,
        verifier: login.verifier,
        returnTo: safeReturnTo(req.query?.returnTo),
      };
      const sealed = await deps.sessions.seal(
        { ...transaction },
        new Date(now().getTime() + LOGIN_TTL_MS),
      );
      return redirect(login.url, [
        serializeCookie(LOGIN_COOKIE, sealed, { maxAgeSeconds: LOGIN_TTL_MS / 1000, secure }),
      ]);
    },

    "GET /auth/callback": async (req) => {
      const query = req.query ?? {};
      const clearLogin = clearCookie(LOGIN_COOKIE, secure);

      if (query.error) {
        return page(403, "No se pudo iniciar sesión", query.error_description ?? query.error, [
          clearLogin,
        ]);
      }

      const cookies = parseCookies(req.headers.cookie);
      const transaction = await deps.sessions.unseal<LoginTransaction>(cookies[LOGIN_COOKIE]);
      if (!transaction || !query.code || transaction.state !== query.state) {
        return page(400, "El inicio de sesión expiró", "Vuelve a intentarlo.", [clearLogin]);
      }

      let claims: SessionClaims;
      try {
        const { sub } = await deps.identity.completeLogin({
          code: query.code,
          verifier: transaction.verifier,
          nonce: transaction.nonce,
          redirectUri: callbackUrl,
        });
        claims = toSessionClaims(sub, await deps.directory.getUser(sub));
      } catch (error) {
        if (error instanceof HttpError) {
          return page(error.status, "No puedes entrar", error.message, [clearLogin]);
        }
        console.error("Login falló", error);
        return page(502, "No se pudo iniciar sesión", "Auth0 no respondió como se esperaba.", [
          clearLogin,
        ]);
      }

      const expiresAt = new Date(now().getTime() + deps.settings.sessionTtlSeconds * 1000);
      return redirect(`${appBaseUrl}${safeReturnTo(transaction.returnTo)}`, [
        clearLogin,
        await sessionCookie(claims, expiresAt),
      ]);
    },

    "GET /auth/logout": async () =>
      redirect(deps.identity.logoutUrl(appBaseUrl), [clearCookie(SESSION_COOKIE, secure)]),
  };

  // ---------- API (JSON, exige sesión) ----------

  const api: Record<string, ApiRoute> = {
    "POST /api/session": async (ctx): Promise<SessionResponse> => {
      // Relee el app_metadata: un cambio de roles, company o team se aplica en
      // la siguiente sesión sin volver a loguearse.
      let claims = ctx.claims;
      try {
        claims = toSessionClaims(claims.sub, await deps.directory.getUser(claims.sub));
        ctx.cookies.push(await sessionCookie(claims, new Date(ctx.sessionExp * 1000)));
      } catch (error) {
        if (error instanceof HttpError) throw error;
        console.warn("No se pudo releer el usuario en Auth0; se usan los datos de la sesión", error);
      }

      const synced = await syncWorker(deps.taskRouter, claims);
      const ref = { sid: synced.worker.sid, identity: synced.identity };
      remember(claims.sub, ref);
      return {
        person: {
          name: claims.name,
          email: claims.email,
          roles: claims.roles,
          company: claims.company,
          team: claims.team,
        },
        worker: {
          sid: synced.worker.sid,
          identity: synced.identity,
          attributes: synced.worker.attributes,
          created: synced.created,
        },
        tokens: issueTokens(ref),
      };
    },

    "POST /api/tokens": async ({ claims }): Promise<TokensResponse> =>
      issueTokens(await workerOf(claims)),

    "POST /api/session/end": async ({ claims }): Promise<EndSessionResponse> => {
      const worker = await workerOf(claims);
      const activities = await deps.taskRouter.listActivities();
      const offline = activities.find((a) => a.name === deps.settings.offlineActivityName);
      if (!offline) {
        throw new HttpError(
          500,
          "no_offline_activity",
          `El workspace no tiene la actividad "${deps.settings.offlineActivityName}".`,
        );
      }
      await deps.taskRouter.setWorkerActivity(worker.sid, offline.sid);
      workerCache.delete(claims.sub);
      return { ok: true };
    },

    "GET /api/skills": async ({ claims }): Promise<SkillsResponse> => ({
      groups: await allowedGroups(claims),
    }),

    "PUT /api/me/skills": async ({ claims, body }): Promise<UpdateSkillsResponse> => {
      const parsed = updateSkillsSchema.safeParse(body);
      if (!parsed.success) {
        throw new HttpError(400, "invalid_body", "Se esperaba { skills: string[] }.");
      }
      const requested = [...new Set(parsed.data.skills)];
      const ref = await workerOf(claims);
      const worker = await deps.taskRouter.getWorker(ref.sid);
      const current = worker.attributes.routing?.skills ?? [];

      const forbidden = forbiddenSkillChanges(
        current,
        requested,
        skillNamesOf(await allowedGroups(claims)),
      );
      if (forbidden.length > 0) {
        throw new HttpError(403, "forbidden_skills", "No puedes cambiar esas skills.", forbidden);
      }

      const updated = await deps.taskRouter.updateWorkerAttributes(ref.sid, {
        ...worker.attributes,
        routing: { ...worker.attributes.routing, skills: requested },
      });
      return { skills: updated.attributes.routing?.skills ?? [] };
    },

    "POST /api/tasks/:taskSid/conference": async ({ claims, body, params }): Promise<ConferenceSyncResponse> => {
      const parsed = conferenceSyncSchema.safeParse(body);
      if (!parsed.success) throw new HttpError(400, "invalid_body", "Se esperaba { workerCallSid }.");
      const task = await assignedTask(claims, params.taskSid!);
      const conference = await activeConference(task.sid);
      const participants = identifyParticipants(
        await deps.conferences.participants(conference.sid),
        parsed.data.workerCallSid,
        typeof task.attributes.call_sid === "string" ? task.attributes.call_sid : undefined,
      );
      await deps.taskRouter.updateTaskAttributes(
        task.sid,
        withConference(task.attributes, conference.sid, participants),
      );
      return { conferenceSid: conference.sid, participants };
    },

    "POST /api/tasks/:taskSid/join": async ({ claims, params }): Promise<JoinChatResponse> => {
      const task = await assignedTask(claims, params.taskSid!);
      const conversationSid = conversationSidOf(task.attributes);
      if (!conversationSid) {
        throw new HttpError(409, "no_conversation", "La tarea no tiene una conversación asociada.");
      }
      const worker = await workerOf(claims);
      const joined = await deps.conversations.ensureParticipant(conversationSid, worker.identity);
      return { conversationSid, joined };
    },

    "POST /api/tasks/:taskSid/end-chat": async ({ claims, params }): Promise<EndChatResponse> => {
      const task = await assignedTask(claims, params.taskSid!);
      // Primero la tarea: si cerrar la conversación falla, queda abierta (recuperable).
      if (task.assignmentStatus === "assigned") {
        await deps.taskRouter.wrapTask(task.sid, "Chat terminado por el agente");
      }
      const conversationSid = conversationSidOf(task.attributes);
      if (!conversationSid) return { conversationClosed: false };
      try {
        await deps.conversations.close(conversationSid);
        return { conversationClosed: true };
      } catch (error) {
        console.error(`No se pudo cerrar la conversación ${conversationSid}`, error);
        return { conversationClosed: false };
      }
    },

    "POST /api/tasks/:taskSid/interactions": async ({ claims, params }): Promise<InteractionsResponse> => {
      const task = await assignedTask(claims, params.taskSid!);
      const worker = await workerOf(claims);
      const query = buildInteractionQuery(task.attributes, task.sid, worker.sid);
      if (!query) return { hasClient: false, interactions: [] };
      if (!deps.interactions) {
        throw new HttpError(503, "not_configured", "El historial de interacciones no está configurado.");
      }
      return { hasClient: true, interactions: await deps.interactions.pull(query) };
    },

    "POST /api/tasks/:taskSid/hold": async ({ claims, body, params }): Promise<HoldResponse> => {
      const parsed = holdSchema.safeParse(body);
      if (!parsed.success) throw new HttpError(400, "invalid_body", "Se esperaba { hold: boolean }.");
      const task = await assignedTask(claims, params.taskSid!);
      const conference = await activeConference(task.sid);
      const customer = customerCallSid(task.attributes);
      if (!customer) throw new HttpError(409, "no_customer", "No se sabe cuál es la llamada del cliente.");
      await deps.conferences.setHold(conference.sid, customer, parsed.data.hold);
      return { hold: parsed.data.hold };
    },

    "POST /api/heartbeat": async ({ claims, body }) => {
      const worker = await workerOf(claims);
      const input = (typeof body === "object" && body !== null ? body : {}) as HeartbeatRequest;
      await deps.connectionMap.upsert(worker.sid, buildHeartbeatData(input, worker, now()));
      return { ok: true };
    },
  };

  async function authenticate(req: HttpRequest) {
    // Header propio: un formulario o un enlace de otro sitio no puede mandarlo,
    // y un fetch de otro origen necesitaría un preflight CORS que no permitimos.
    if (req.headers[API_CSRF_HEADER] !== API_CSRF_VALUE) {
      throw new HttpError(403, "csrf", "Falta el header de la app.");
    }
    const sealed = parseCookies(req.headers.cookie)[SESSION_COOKIE];
    const session = await deps.sessions.unseal<SessionClaims>(sealed);
    const claims = session ? sessionClaimsSchema.safeParse(session) : undefined;
    if (!session || !claims?.success) {
      throw new HttpError(401, "unauthenticated", "La sesión no existe o expiró.");
    }
    return { claims: claims.data, sessionExp: session.exp };
  }

  return async (req) => {
    const key = `${req.method} ${req.path}`;
    try {
      const pageRoute = pages[key];
      if (pageRoute) return await pageRoute(req);

      let route = api[key];
      const params: Record<string, string> = {};
      const taskMatch = TASK_ROUTE.exec(req.path);
      if (!route && taskMatch) {
        route = api[`${req.method} /api/tasks/:taskSid/${taskMatch[2]}`];
        params.taskSid = taskMatch[1]!;
      }
      if (!route) throw new HttpError(404, "not_found", `No existe ${key}`);

      const { claims, sessionExp } = await authenticate(req);
      const cookies: string[] = [];
      const result = await route({ claims, sessionExp, body: parseBody(req.body), cookies, params });
      return { ...json(200, result), cookies };
    } catch (error) {
      if (error instanceof HttpError) {
        return json(error.status, {
          error: error.code,
          message: error.message,
          details: error.details,
        });
      }
      console.error("Error no controlado", error);
      return json(500, { error: "internal", message: "Error interno del BFF." });
    }
  };
}

function parseBody(body: string | undefined): unknown {
  if (!body) return undefined;
  try {
    return JSON.parse(body);
  } catch {
    throw new HttpError(400, "invalid_json", "El body no es JSON válido.");
  }
}

function json(status: number, body: unknown): HttpResponse {
  return {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    body: JSON.stringify(body),
  };
}

function redirect(location: string, cookies: string[]): HttpResponse {
  return { status: 302, headers: { Location: location, "Cache-Control": "no-store" }, cookies, body: "" };
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function page(status: number, title: string, message: string, cookies: string[]): HttpResponse {
  const body = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;height:100vh;margin:0;color:#121c2d}
main{text-align:center;max-width:28rem;padding:1rem}a{color:#0263e0}</style></head>
<body><main><h1 style="font-size:1.25rem">${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p>
<p><a href="/auth/login">Volver a iniciar sesión</a></p></main></body></html>`;
  return {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    cookies,
    body,
  };
}
