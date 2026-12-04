import type { AccountSkillCatalog, WorkerAttributes } from "@flex-clone/shared";
import type { Auth0User } from "../auth/profile";
import type { InteractionQuery, InteractionRecord } from "../callcentre/interactions";
import type {
  ActivityRecord,
  ConferenceGateway,
  ConnectionMap,
  ConversationsGateway,
  InteractionHistory,
  ParticipantRecord,
  TaskRecord,
  IdentityProvider,
  LoginRequest,
  SkillCatalogSource,
  TaskRouterGateway,
  TokenIssuer,
  UserDirectory,
  WorkerRecord,
} from "../ports";

export class FakeTaskRouter implements TaskRouterGateway {
  readonly workers = new Map<string, WorkerRecord>();
  readonly tasks = new Map<string, TaskRecord>();
  /** taskSid → (workerSid → estado de la reserva) */
  readonly reservations = new Map<string, Map<string, string>>();
  readonly activityOf = new Map<string, string>();
  activities: ActivityRecord[] = [
    { sid: "WA_READY", name: "Ready", available: true },
    { sid: "WA_OFFLINE", name: "Offline", available: false },
  ];
  private nextSid = 100;

  addWorker(worker: WorkerRecord): void {
    this.workers.set(worker.sid, structuredClone(worker));
  }

  async findWorkersByEmail(email: string): Promise<WorkerRecord[]> {
    return [...this.workers.values()].filter((w) => w.attributes.email === email);
  }

  async getWorker(sid: string): Promise<WorkerRecord> {
    const worker = this.workers.get(sid);
    if (!worker) throw new Error(`no existe ${sid}`);
    return structuredClone(worker);
  }

  async createWorker(friendlyName: string, attributes: WorkerAttributes): Promise<WorkerRecord> {
    const worker = { sid: `WK${this.nextSid++}`, friendlyName, attributes };
    this.addWorker(worker);
    return structuredClone(worker);
  }

  async updateWorkerAttributes(sid: string, attributes: WorkerAttributes): Promise<WorkerRecord> {
    const worker = await this.getWorker(sid);
    worker.attributes = structuredClone(attributes);
    this.addWorker(worker);
    return worker;
  }

  async listActivities(): Promise<ActivityRecord[]> {
    return this.activities;
  }

  async setWorkerActivity(sid: string, activitySid: string): Promise<void> {
    this.activityOf.set(sid, activitySid);
  }

  addTask(task: TaskRecord, reservedBy?: { workerSid: string; status: string }): void {
    this.tasks.set(task.sid, structuredClone(task));
    if (reservedBy) {
      this.reservations.set(task.sid, new Map([[reservedBy.workerSid, reservedBy.status]]));
    }
  }

  async getTask(taskSid: string): Promise<TaskRecord> {
    const task = this.tasks.get(taskSid);
    if (!task) throw new Error(`no existe ${taskSid}`);
    return structuredClone(task);
  }

  async wrapTask(taskSid: string): Promise<void> {
    const task = await this.getTask(taskSid);
    this.tasks.set(taskSid, { ...task, assignmentStatus: "wrapping" });
  }

  async updateTaskAttributes(taskSid: string, attributes: Record<string, unknown>): Promise<void> {
    const task = await this.getTask(taskSid);
    this.tasks.set(taskSid, { ...task, attributes: structuredClone(attributes) });
  }

  async reservationStatuses(taskSid: string, workerSid: string): Promise<string[]> {
    const status = this.reservations.get(taskSid)?.get(workerSid);
    return status ? [status] : [];
  }
}

export class FakeConversations implements ConversationsGateway {
  readonly participants = new Map<string, string[]>();
  readonly closed = new Set<string>();
  failClose = false;

  async ensureParticipant(conversationSid: string, identity: string): Promise<boolean> {
    const list = this.participants.get(conversationSid) ?? [];
    if (list.includes(identity)) return false;
    this.participants.set(conversationSid, [...list, identity]);
    return true;
  }

  async close(conversationSid: string): Promise<void> {
    if (this.failClose) throw new Error("Twilio caído");
    this.closed.add(conversationSid);
  }
}

export class FakeInteractions implements InteractionHistory {
  readonly queries: InteractionQuery[] = [];
  records: InteractionRecord[] = [];
  async pull(query: InteractionQuery): Promise<InteractionRecord[]> {
    this.queries.push(query);
    return this.records;
  }
}

export class FakeConferences implements ConferenceGateway {
  /** friendlyName (taskSid) → conferencia */
  readonly active = new Map<string, { sid: string; participants: ParticipantRecord[] }>();

  async findActive(friendlyName: string) {
    const conference = this.active.get(friendlyName);
    return conference ? { sid: conference.sid } : null;
  }

  async participants(conferenceSid: string): Promise<ParticipantRecord[]> {
    return [...this.active.values()].find((c) => c.sid === conferenceSid)?.participants ?? [];
  }

  async setHold(conferenceSid: string, callSid: string, hold: boolean): Promise<void> {
    const participant = (await this.participants(conferenceSid)).find((p) => p.callSid === callSid);
    if (!participant) throw new Error(`no existe ${callSid}`);
    participant.hold = hold;
  }
}

export class FakeTokens implements TokenIssuer {
  readonly ttlSeconds = 3600;
  taskRouterToken(worker: { sid: string; identity: string }): string {
    return `tr-token:${worker.sid}:${worker.identity}`;
  }
  voiceToken(worker: { sid: string; identity: string }): string {
    return `voice-token:${worker.identity}`;
  }
  conversationsToken(worker: { sid: string; identity: string }): string {
    return `conv-token:${worker.identity}`;
  }
}

export class FakeConnectionMap implements ConnectionMap {
  readonly items = new Map<string, Record<string, unknown>>();
  async upsert(key: string, data: Record<string, unknown>): Promise<void> {
    this.items.set(key, data);
  }
}

export class StaticCatalog implements SkillCatalogSource {
  constructor(private readonly catalog: AccountSkillCatalog) {}
  async get(): Promise<AccountSkillCatalog> {
    return this.catalog;
  }
}

/** Auth0 de mentira: el "code" es el sub de la persona que inicia sesión. */
export class FakeIdentity implements IdentityProvider {
  lastRequest: LoginRequest | undefined;

  newLoginRequest(redirectUri: string): LoginRequest {
    this.lastRequest = {
      url: `https://auth0.test/authorize?redirect_uri=${encodeURIComponent(redirectUri)}`,
      state: "estado-123",
      nonce: "nonce-123",
      verifier: "verifier-123",
    };
    return this.lastRequest;
  }

  async completeLogin(input: { code: string; verifier: string; nonce: string }) {
    if (input.verifier !== "verifier-123" || input.nonce !== "nonce-123") {
      throw new Error("verifier o nonce incorrectos");
    }
    return { sub: input.code };
  }

  logoutUrl(returnTo: string): string {
    return `https://auth0.test/v2/logout?returnTo=${encodeURIComponent(returnTo)}`;
  }
}

export class FakeDirectory implements UserDirectory {
  readonly users = new Map<string, Auth0User>();
  failing = false;

  async getUser(sub: string): Promise<Auth0User> {
    if (this.failing) throw new Error("Auth0 caído");
    const user = this.users.get(sub);
    if (!user) throw new Error(`no existe ${sub}`);
    return structuredClone(user);
  }
}
