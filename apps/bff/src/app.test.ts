import type { AccountSkillCatalog } from "@flex-clone/shared";
import { describe, expect, it, vi } from "vitest";
import { createApp, LOGIN_COOKIE, safeReturnTo, SESSION_COOKIE } from "./app";
import { SessionCodec } from "./auth/sessionCodec";
import type { HttpRequest, HttpResponse } from "./http/types";
import {
  FakeConferences,
  FakeConnectionMap,
  FakeConversations,
  FakeInteractions,
  FakeDirectory,
  FakeIdentity,
  FakeTaskRouter,
  FakeTokens,
  StaticCatalog,
} from "./testing/fakes";

const catalog: AccountSkillCatalog = {
  ac: {
    default: [{ label: "Chat", skills: [{ name: "in_chat_ac" }] }],
    mercado: [{ label: "Mercado", skills: [{ name: "in_chat_mer", in_progress: true }] }],
  },
};

const NOW = new Date("2026-12-04T12:00:00.000Z");

function setup() {
  const taskRouter = new FakeTaskRouter();
  const connectionMap = new FakeConnectionMap();
  const directory = new FakeDirectory();
  const identity = new FakeIdentity();
  const conferences = new FakeConferences();
  const conversations = new FakeConversations();
  const interactions = new FakeInteractions();
  let now = NOW;

  directory.users.set("auth0|agente", {
    email: "agente@acuba.com",
    name: "Agente Uno",
    app_metadata: { company: "ac", flex: { roles: ["agent"], team: ["mercado"] } },
  });
  directory.users.set("auth0|sinrol", {
    email: "sinrol@acuba.com",
    app_metadata: { flex: { roles: [] } },
  });

  const app = createApp({
    sessions: new SessionCodec("x".repeat(64), () => now),
    identity,
    directory,
    taskRouter,
    tokens: new FakeTokens(),
    connectionMap,
    skillCatalog: new StaticCatalog(catalog),
    conferences,
    conversations,
    interactions,
    settings: {
      appBaseUrl: "http://localhost:5173",
      defaultCompany: "ac",
      offlineActivityName: "Offline",
      sessionTtlSeconds: 12 * 3600,
    },
    now: () => now,
  });

  /** Simula el navegador: guarda las cookies que el BFF va poniendo. */
  const jar = new Map<string, string>();
  const send = async (req: Omit<HttpRequest, "headers"> & { headers?: HttpRequest["headers"] }) => {
    const res = await app({
      ...req,
      headers: {
        cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
        ...req.headers,
      },
    });
    for (const cookie of res.cookies ?? []) {
      const [pair] = cookie.split(";");
      const [name, ...rest] = (pair ?? "").split("=");
      const value = rest.join("=");
      if (/Max-Age=0/.test(cookie)) jar.delete(name!);
      else jar.set(name!, value);
    }
    return res;
  };

  const login = async (sub: string): Promise<HttpResponse> => {
    await send({ method: "GET", path: "/auth/login" });
    return send({
      method: "GET",
      path: "/auth/callback",
      query: { code: sub, state: "estado-123" },
    });
  };

  const api = async (method: string, path: string, body?: unknown) => {
    const res = await send({
      method,
      path,
      headers: { "x-requested-with": "flex-clone" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: res.status, body: res.body ? JSON.parse(res.body) : null, res };
  };

  return {
    app,
    send,
    login,
    api,
    jar,
    taskRouter,
    connectionMap,
    directory,
    identity,
    conferences,
    conversations,
    interactions,
    advance: (ms: number) => {
      now = new Date(now.getTime() + ms);
    },
  };
}

describe("login (como customer-360)", () => {
  it("GET /auth/login redirige a Auth0 con el callback de la app y guarda el login en curso", async () => {
    const { send, jar } = setup();
    const res = await send({ method: "GET", path: "/auth/login" });
    expect(res.status).toBe(302);
    expect(res.headers.Location).toContain(
      encodeURIComponent("http://localhost:5173/auth/callback"),
    );
    expect(jar.has(LOGIN_COOKIE)).toBe(true);
    expect(res.cookies?.[0]).toMatch(/HttpOnly; SameSite=Lax/);
  });

  it("el callback crea la sesión y vuelve a la app", async () => {
    const { login, jar } = setup();
    const res = await login("auth0|agente");
    expect(res.status).toBe(302);
    expect(res.headers.Location).toBe("http://localhost:5173/");
    expect(jar.has(SESSION_COOKIE)).toBe(true);
    expect(jar.has(LOGIN_COOKIE)).toBe(false);
  });

  it("el callback rechaza un state que no coincide", async () => {
    const { send } = setup();
    await send({ method: "GET", path: "/auth/login" });
    const res = await send({
      method: "GET",
      path: "/auth/callback",
      query: { code: "auth0|agente", state: "otro" },
    });
    expect(res.status).toBe(400);
    expect(res.body).toContain("expiró");
  });

  it("el callback sin login en curso no crea sesión", async () => {
    const { send, jar } = setup();
    const res = await send({
      method: "GET",
      path: "/auth/callback",
      query: { code: "auth0|agente", state: "estado-123" },
    });
    expect(res.status).toBe(400);
    expect(jar.has(SESSION_COOKIE)).toBe(false);
  });

  it("una persona sin rol no puede entrar", async () => {
    const { login, jar } = setup();
    const res = await login("auth0|sinrol");
    expect(res.status).toBe(403);
    expect(res.body).toContain("rol");
    expect(jar.has(SESSION_COOKIE)).toBe(false);
  });

  it("muestra el error que devuelve Auth0, escapado", async () => {
    const { send } = setup();
    const res = await send({
      method: "GET",
      path: "/auth/callback",
      query: { error: "access_denied", error_description: "<b>bloqueado</b>" },
    });
    expect(res.status).toBe(403);
    expect(res.body).toContain("&#60;b&#62;bloqueado");
  });

  it("GET /auth/logout borra la sesión y redirige al logout de Auth0", async () => {
    const { login, send, jar } = setup();
    await login("auth0|agente");
    const res = await send({ method: "GET", path: "/auth/logout" });
    expect(res.headers.Location).toContain("auth0.test/v2/logout");
    expect(jar.has(SESSION_COOKIE)).toBe(false);
  });
});

describe("protección de la API", () => {
  it("sin sesión responde 401", async () => {
    const { api } = setup();
    expect((await api("POST", "/api/session")).status).toBe(401);
  });

  it("sin el header de la app responde 403 aunque haya sesión", async () => {
    const { login, send } = setup();
    await login("auth0|agente");
    const res = await send({ method: "POST", path: "/api/session" });
    expect(res.status).toBe(403);
  });

  it("una cookie de sesión alterada no sirve", async () => {
    const { login, api, jar } = setup();
    await login("auth0|agente");
    jar.set(SESSION_COOKIE, `${jar.get(SESSION_COOKIE)}x`);
    expect((await api("POST", "/api/session")).status).toBe(401);
  });

  it("la sesión expira", async () => {
    const { login, api, advance } = setup();
    await login("auth0|agente");
    advance(13 * 3600 * 1000);
    expect((await api("POST", "/api/session")).status).toBe(401);
  });

  it("una ruta que no existe responde 404", async () => {
    const { api } = setup();
    expect((await api("GET", "/api/nada")).status).toBe(404);
  });
});

describe("POST /api/session", () => {
  it("crea el worker, devuelve los tokens y la persona", async () => {
    const { login, api } = setup();
    await login("auth0|agente");
    const { status, body } = await api("POST", "/api/session");
    expect(status).toBe(200);
    expect(body.person).toMatchObject({ email: "agente@acuba.com", roles: ["agent"] });
    expect(body.worker).toMatchObject({ identity: "agente_40acuba_2Ecom", created: true });
    expect(body.tokens.taskRouter).toContain(body.worker.sid);
    expect(body.tokens.voice).toBe("voice-token:agente_40acuba_2Ecom");
    expect(body.tokens.conversations).toBe("conv-token:agente_40acuba_2Ecom");
  });

  it("relee el app_metadata: un cambio de rol se aplica sin volver a loguearse", async () => {
    const { login, api, directory } = setup();
    await login("auth0|agente");
    directory.users.get("auth0|agente")!.app_metadata!.flex!.roles = ["agent", "supervisor"];

    const { body } = await api("POST", "/api/session");
    expect(body.person.roles).toEqual(["agent", "supervisor"]);
  });

  it("si Auth0 no responde, usa los datos de la sesión", async () => {
    const { login, api, directory } = setup();
    await login("auth0|agente");
    directory.failing = true;
    const { status, body } = await api("POST", "/api/session");
    expect(status).toBe(200);
    expect(body.person.email).toBe("agente@acuba.com");
  });
});

describe("POST /api/session/end", () => {
  it("pasa al agente a Offline", async () => {
    const { login, api, taskRouter } = setup();
    await login("auth0|agente");
    const session = await api("POST", "/api/session");
    expect((await api("POST", "/api/session/end")).status).toBe(200);
    expect(taskRouter.activityOf.get(session.body.worker.sid)).toBe("WA_OFFLINE");
  });
});

describe("skills", () => {
  it("GET /api/skills devuelve los grupos de los teams de la persona", async () => {
    const { login, api } = setup();
    await login("auth0|agente");
    const { body } = await api("GET", "/api/skills");
    expect(body.groups.map((g: { label: string }) => g.label)).toEqual(["Mercado"]);
  });

  it("PUT /api/me/skills guarda skills permitidas y conserva levels y skills ajenas", async () => {
    const { login, api, taskRouter } = setup();
    await login("auth0|agente");
    const session = await api("POST", "/api/session");
    const sid = session.body.worker.sid as string;
    const worker = await taskRouter.getWorker(sid);
    await taskRouter.updateWorkerAttributes(sid, {
      ...worker.attributes,
      routing: { skills: ["supervisor_puso_esto"], levels: { x: 1 } },
    });

    const res = await api("PUT", "/api/me/skills", {
      skills: ["supervisor_puso_esto", "in_chat_mer", "in_chat_mer_in_progress"],
    });

    expect(res.status).toBe(200);
    expect((await taskRouter.getWorker(sid)).attributes.routing).toEqual({
      skills: ["supervisor_puso_esto", "in_chat_mer", "in_chat_mer_in_progress"],
      levels: { x: 1 },
    });
  });

  it("PUT /api/me/skills rechaza skills fuera del catálogo permitido", async () => {
    const { login, api } = setup();
    await login("auth0|agente");
    await api("POST", "/api/session");
    const res = await api("PUT", "/api/me/skills", { skills: ["in_chat_ac"] });
    expect(res.status).toBe(403);
    expect(res.body.details).toEqual(["in_chat_ac"]);
  });

  it("PUT /api/me/skills valida el body", async () => {
    const { login, api } = setup();
    await login("auth0|agente");
    await api("POST", "/api/session");
    expect((await api("PUT", "/api/me/skills", { skills: "no" })).status).toBe(400);
  });
});

describe("POST /api/heartbeat", () => {
  it("escribe en la map con la clave del worker de la sesión", async () => {
    const { login, api, connectionMap } = setup();
    await login("auth0|agente");
    const session = await api("POST", "/api/session");
    await api("POST", "/api/heartbeat", { level: "good", workerSid: "WK_DE_OTRO" });
    const item = connectionMap.items.get(session.body.worker.sid);
    expect(item).toMatchObject({ workerSid: session.body.worker.sid, level: "good" });
    expect(connectionMap.items.has("WK_DE_OTRO")).toBe(false);
  });
});

describe("llamadas: conferencia y espera", () => {
  const TASK = `WT${"a".repeat(32)}`;
  const CA_WORKER = `CA${"1".repeat(32)}`;
  const CA_CUSTOMER = `CA${"2".repeat(32)}`;

  async function withVoiceTask(status = "accepted") {
    const ctx = setup();
    await ctx.login("auth0|agente");
    const session = await ctx.api("POST", "/api/session");
    const workerSid = session.body.worker.sid as string;
    ctx.taskRouter.addTask(
      { sid: TASK, channel: "voice", assignmentStatus: "assigned", attributes: { call_sid: CA_CUSTOMER, context: { skill: "in_call" } } },
      { workerSid, status },
    );
    ctx.conferences.active.set(TASK, {
      sid: "CF1",
      participants: [
        { callSid: CA_CUSTOMER, label: null, hold: false },
        { callSid: CA_WORKER, label: null, hold: false },
      ],
    });
    return ctx;
  }

  it("anota la conferencia en la tarea como Flex", async () => {
    const { api, taskRouter } = await withVoiceTask();
    const res = await api("POST", `/api/tasks/${TASK}/conference`, { workerCallSid: CA_WORKER });
    expect(res.status).toBe(200);
    expect((await taskRouter.getTask(TASK)).attributes).toEqual({
      call_sid: CA_CUSTOMER,
      context: { skill: "in_call" },
      conference: { sid: "CF1", participants: { worker: CA_WORKER, customer: CA_CUSTOMER } },
    });
  });

  it("pone y saca al cliente de espera", async () => {
    const { api, conferences } = await withVoiceTask();
    expect((await api("POST", `/api/tasks/${TASK}/hold`, { hold: true })).status).toBe(200);
    expect(conferences.active.get(TASK)!.participants.find((p) => p.callSid === CA_CUSTOMER)!.hold).toBe(true);
    await api("POST", `/api/tasks/${TASK}/hold`, { hold: false });
    expect(conferences.active.get(TASK)!.participants.find((p) => p.callSid === CA_CUSTOMER)!.hold).toBe(false);
  });

  it("no deja operar una tarea que no está asignada a la persona", async () => {
    const { api } = await withVoiceTask("pending");
    const res = await api("POST", `/api/tasks/${TASK}/hold`, { hold: true });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("not_your_task");
  });

  it("sin conferencia activa responde 409", async () => {
    const { api, conferences } = await withVoiceTask();
    conferences.active.clear();
    expect((await api("POST", `/api/tasks/${TASK}/hold`, { hold: true })).status).toBe(409);
  });

  it("valida el SID de la llamada del worker", async () => {
    const { api } = await withVoiceTask();
    expect((await api("POST", `/api/tasks/${TASK}/conference`, { workerCallSid: "x" })).status).toBe(400);
  });

  it("una acción de tarea que no existe responde 404", async () => {
    const { api } = await withVoiceTask();
    expect((await api("POST", `/api/tasks/${TASK}/borrar`)).status).toBe(404);
  });
});

describe("chats: unirse y terminar", () => {
  const TASK = `WT${"b".repeat(32)}`;
  const CONV = `CH${"c".repeat(32)}`;

  async function withChatTask(status = "accepted", attributes: Record<string, unknown> = { conversationSid: CONV }) {
    const ctx = setup();
    await ctx.login("auth0|agente");
    const session = await ctx.api("POST", "/api/session");
    ctx.taskRouter.addTask(
      { sid: TASK, channel: "chat", assignmentStatus: "assigned", attributes },
      { workerSid: session.body.worker.sid as string, status },
    );
    return ctx;
  }

  it("agrega al agente a la conversación con su identity, una sola vez", async () => {
    const { api, conversations } = await withChatTask();
    const first = await api("POST", `/api/tasks/${TASK}/join`);
    expect(first.body).toEqual({ conversationSid: CONV, joined: true });
    const again = await api("POST", `/api/tasks/${TASK}/join`);
    expect(again.body.joined).toBe(false);
    expect(conversations.participants.get(CONV)).toEqual(["agente_40acuba_2Ecom"]);
  });

  it("no deja unirse a un chat que no está asignado a la persona", async () => {
    const { api } = await withChatTask("pending");
    expect((await api("POST", `/api/tasks/${TASK}/join`)).status).toBe(403);
  });

  it("una tarea sin conversación responde 409", async () => {
    const { api } = await withChatTask("accepted", {});
    expect((await api("POST", `/api/tasks/${TASK}/join`)).body.error).toBe("no_conversation");
  });

  it("terminar pasa la tarea a cierre y después cierra la conversación", async () => {
    const { api, taskRouter, conversations } = await withChatTask();
    const res = await api("POST", `/api/tasks/${TASK}/end-chat`);
    expect(res.body).toEqual({ conversationClosed: true });
    expect((await taskRouter.getTask(TASK)).assignmentStatus).toBe("wrapping");
    expect(conversations.closed.has(CONV)).toBe(true);
  });

  it("si cerrar la conversación falla, la tarea igual queda en cierre", async () => {
    const { api, taskRouter, conversations } = await withChatTask();
    conversations.failClose = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await api("POST", `/api/tasks/${TASK}/end-chat`);
    expect(res.body).toEqual({ conversationClosed: false });
    expect((await taskRouter.getTask(TASK)).assignmentStatus).toBe("wrapping");
  });
});

describe("POST /api/tasks/:taskSid/interactions", () => {
  const TASK = `WT${"d".repeat(32)}`;

  async function withTask(attributes: Record<string, unknown>, status = "accepted") {
    const ctx = setup();
    await ctx.login("auth0|agente");
    const session = await ctx.api("POST", "/api/session");
    ctx.taskRouter.addTask(
      { sid: TASK, channel: "chat", assignmentStatus: "assigned", attributes },
      { workerSid: session.body.worker.sid as string, status },
    );
    return { ...ctx, workerSid: session.body.worker.sid as string };
  }

  it("consulta con los datos de la tarea y del worker de la sesión", async () => {
    const ctx = await withTask({ client: { userID: 7, email: "c@x.com" }, task: { type: "App Report" } });
    ctx.interactions.records = [{ interaction: { agent: "Ana" }, foundBy: "userId" }];
    const res = await ctx.api("POST", `/api/tasks/${TASK}/interactions`);
    expect(res.body).toEqual({ hasClient: true, interactions: [{ interaction: { agent: "Ana" }, foundBy: "userId" }] });
    expect(ctx.interactions.queries[0]).toMatchObject({ userId: 7, email: "c@x.com", taskId: TASK, workerSID: ctx.workerSid });
  });

  it("sin cliente en la tarea no consulta", async () => {
    const ctx = await withTask({});
    const res = await ctx.api("POST", `/api/tasks/${TASK}/interactions`);
    expect(res.body).toEqual({ hasClient: false, interactions: [] });
    expect(ctx.interactions.queries).toHaveLength(0);
  });

  it("solo para tareas asignadas a la persona", async () => {
    const ctx = await withTask({ client: { userID: 7 } }, "pending");
    expect((await ctx.api("POST", `/api/tasks/${TASK}/interactions`)).status).toBe(403);
  });
});

describe("volver a la página de origen después del login", () => {
  it("vuelve a la ruta interna pedida", async () => {
    const { send } = setup();
    await send({ method: "GET", path: "/auth/login", query: { returnTo: "/panel-v2" } });
    const res = await send({ method: "GET", path: "/auth/callback", query: { code: "auth0|agente", state: "estado-123" } });
    expect(res.headers.Location).toBe("http://localhost:5173/panel-v2");
  });

  it("no permite redirigir a otro sitio", () => {
    expect(safeReturnTo("//evil.com")).toBe("/");
    expect(safeReturnTo("https://evil.com")).toBe("/");
    expect(safeReturnTo("/auth/logout")).toBe("/");
    expect(safeReturnTo(undefined)).toBe("/");
    expect(safeReturnTo("/panel-v2?x=1")).toBe("/panel-v2?x=1");
  });
});
