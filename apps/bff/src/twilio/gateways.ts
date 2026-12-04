import type { WorkerAttributes } from "@flex-clone/shared";
import twilio from "twilio";
import { CONNECTION_ITEM_TTL_SECONDS, CONNECTION_MAP_NAME } from "../heartbeat/heartbeat";
import type {
  ActivityRecord,
  ConferenceGateway,
  ConnectionMap,
  ConversationsGateway,
  ParticipantRecord,
  TaskRecord,
  TaskRouterGateway,
  TokenIssuer,
  WorkerRecord,
} from "../ports";
import type { TwilioSecret } from "./credentials";

type TwilioClient = ReturnType<typeof twilio>;

export function createTwilioClient(secret: TwilioSecret): TwilioClient {
  return twilio(secret.TWILIO_API_KEY, secret.TWILIO_API_SECRET, { accountSid: secret.ACCOUNT_SID });
}

function toRecord(worker: { sid: string; friendlyName: string; attributes: string }): WorkerRecord {
  let attributes: WorkerAttributes = {};
  try {
    attributes = JSON.parse(worker.attributes || "{}") as WorkerAttributes;
  } catch {
    console.warn(`Worker ${worker.sid} tiene atributos que no son JSON; se tratan como vacíos.`);
  }
  return { sid: worker.sid, friendlyName: worker.friendlyName, attributes };
}

function isTwilioStatus(error: unknown, status: number): boolean {
  return typeof error === "object" && error !== null && "status" in error && error.status === status;
}

export class TwilioTaskRouter implements TaskRouterGateway {
  constructor(
    private readonly client: TwilioClient,
    private readonly workspaceSid: string,
  ) {}

  private get workspace() {
    return this.client.taskrouter.v1.workspaces(this.workspaceSid);
  }

  async findWorkersByEmail(email: string): Promise<WorkerRecord[]> {
    const workers = await this.workspace.workers.list({
      targetWorkersExpression: `email == ${JSON.stringify(email)}`,
      limit: 5,
    });
    return workers.map(toRecord);
  }

  async getWorker(sid: string): Promise<WorkerRecord> {
    return toRecord(await this.workspace.workers(sid).fetch());
  }

  async createWorker(friendlyName: string, attributes: WorkerAttributes): Promise<WorkerRecord> {
    return toRecord(
      await this.workspace.workers.create({ friendlyName, attributes: JSON.stringify(attributes) }),
    );
  }

  async updateWorkerAttributes(sid: string, attributes: WorkerAttributes): Promise<WorkerRecord> {
    return toRecord(
      await this.workspace.workers(sid).update({ attributes: JSON.stringify(attributes) }),
    );
  }

  async listActivities(): Promise<ActivityRecord[]> {
    const activities = await this.workspace.activities.list();
    return activities.map((a) => ({ sid: a.sid, name: a.friendlyName, available: a.available }));
  }

  async setWorkerActivity(sid: string, activitySid: string): Promise<void> {
    await this.workspace.workers(sid).update({ activitySid, rejectPendingReservations: true });
  }

  async getTask(taskSid: string): Promise<TaskRecord> {
    const task = await this.workspace.tasks(taskSid).fetch();
    let attributes: Record<string, unknown> = {};
    try {
      attributes = JSON.parse(task.attributes || "{}") as Record<string, unknown>;
    } catch {
      console.warn(`Tarea ${taskSid} tiene atributos que no son JSON`);
    }
    return {
      sid: task.sid,
      channel: task.taskChannelUniqueName,
      assignmentStatus: task.assignmentStatus,
      attributes,
    };
  }

  async wrapTask(taskSid: string, reason: string): Promise<void> {
    await this.workspace.tasks(taskSid).update({ assignmentStatus: "wrapping", reason });
  }

  async updateTaskAttributes(taskSid: string, attributes: Record<string, unknown>): Promise<void> {
    await this.workspace.tasks(taskSid).update({ attributes: JSON.stringify(attributes) });
  }

  async reservationStatuses(taskSid: string, workerSid: string): Promise<string[]> {
    const reservations = await this.workspace.tasks(taskSid).reservations.list({ workerSid });
    return reservations.map((r) => r.reservationStatus);
  }
}

export class TwilioConversations implements ConversationsGateway {
  constructor(
    private readonly client: TwilioClient,
    private readonly serviceSid: string,
  ) {}

  private conversation(sid: string) {
    return this.client.conversations.v1.services(this.serviceSid).conversations(sid);
  }

  async ensureParticipant(conversationSid: string, identity: string): Promise<boolean> {
    const participants = await this.conversation(conversationSid).participants.list();
    if (participants.some((p) => p.identity === identity)) return false;
    try {
      // Con webhooks: así se enteran los que escuchan la conversación (bridges, Flex).
      await this.conversation(conversationSid).participants.create({
        identity,
        xTwilioWebhookEnabled: "true",
      });
    } catch (error) {
      // 409: ya es participante (lo agregó otro proceso entre medio).
      if (!isTwilioStatus(error, 409)) throw error;
      return false;
    }
    return true;
  }

  async close(conversationSid: string): Promise<void> {
    await this.conversation(conversationSid).update({ state: "closed", xTwilioWebhookEnabled: "true" });
  }
}

export class TwilioConferences implements ConferenceGateway {
  constructor(private readonly client: TwilioClient) {}

  async findActive(friendlyName: string): Promise<{ sid: string } | null> {
    const [conference] = await this.client.conferences.list({
      friendlyName,
      status: "in-progress",
      limit: 1,
    });
    return conference ? { sid: conference.sid } : null;
  }

  async participants(conferenceSid: string): Promise<ParticipantRecord[]> {
    const participants = await this.client.conferences(conferenceSid).participants.list();
    return participants.map((p) => ({ callSid: p.callSid, label: p.label ?? null, hold: p.hold }));
  }

  async setHold(conferenceSid: string, callSid: string, hold: boolean): Promise<void> {
    await this.client.conferences(conferenceSid).participants(callSid).update({ hold });
  }
}

export class TwilioTokens implements TokenIssuer {
  constructor(
    private readonly secret: TwilioSecret,
    readonly ttlSeconds: number,
  ) {}

  taskRouterToken(worker: { sid: string; identity: string }): string {
    const { AccessToken } = twilio.jwt;
    const token = new AccessToken(
      this.secret.ACCOUNT_SID,
      this.secret.TWILIO_API_KEY,
      this.secret.TWILIO_API_SECRET,
      { identity: worker.identity, ttl: this.ttlSeconds },
    );
    token.addGrant(
      new AccessToken.TaskRouterGrant({
        workspaceSid: this.secret.WORKSPACE_SID,
        workerSid: worker.sid,
        role: "worker",
      }),
    );
    return token.toJwt();
  }

  conversationsToken(worker: { sid: string; identity: string }): string {
    const { AccessToken } = twilio.jwt;
    const token = new AccessToken(
      this.secret.ACCOUNT_SID,
      this.secret.TWILIO_API_KEY,
      this.secret.TWILIO_API_SECRET,
      { identity: worker.identity, ttl: this.ttlSeconds },
    );
    token.addGrant(new AccessToken.ChatGrant({ serviceSid: this.secret.CONVERSATION_SERVICE_SID }));
    return token.toJwt();
  }

  voiceToken(worker: { sid: string; identity: string }): string {
    const { AccessToken } = twilio.jwt;
    const token = new AccessToken(
      this.secret.ACCOUNT_SID,
      this.secret.TWILIO_API_KEY,
      this.secret.TWILIO_API_SECRET,
      { identity: worker.identity, ttl: this.ttlSeconds },
    );
    // Solo recibir: las llamadas salientes (M4) necesitan una TwiML App.
    token.addGrant(new AccessToken.VoiceGrant({ incomingAllow: true }));
    return token.toJwt();
  }
}

/** Mismo comportamiento que el serverless original: crea la map si falta y hace upsert. */
export class TwilioConnectionMap implements ConnectionMap {
  private mapEnsured = false;

  constructor(
    private readonly client: TwilioClient,
    private readonly serviceSid: string,
  ) {}

  private get service() {
    return this.client.sync.v1.services(this.serviceSid);
  }

  private async ensureMap(): Promise<void> {
    if (this.mapEnsured) return;
    try {
      await this.service.syncMaps(CONNECTION_MAP_NAME).fetch();
    } catch (error) {
      if (!isTwilioStatus(error, 404)) throw error;
      try {
        await this.service.syncMaps.create({ uniqueName: CONNECTION_MAP_NAME });
      } catch (createError) {
        if (!isTwilioStatus(createError, 409)) throw createError;
      }
    }
    this.mapEnsured = true;
  }

  async upsert(key: string, data: Record<string, unknown>): Promise<void> {
    await this.ensureMap();
    const items = this.service.syncMaps(CONNECTION_MAP_NAME).syncMapItems;
    const write = { data, itemTtl: CONNECTION_ITEM_TTL_SECONDS };
    try {
      await items(key).update(write);
    } catch (error) {
      if (!isTwilioStatus(error, 404)) throw error;
      this.mapEnsured = false;
      try {
        await items.create({ key, ...write });
      } catch (createError) {
        if (!isTwilioStatus(createError, 409)) throw createError;
        await items(key).update(write);
      }
    }
  }
}
