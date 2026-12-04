import { createApp } from "./app";
import { Auth0Directory, Auth0Login } from "./auth/auth0";
import { AwsInteractionHistory } from "./callcentre/awsInteractions";
import { SessionCodec } from "./auth/sessionCodec";
import { readEnv, skillCatalogUrl } from "./env";
import type { HttpRequest, HttpResponse } from "./http/types";
import { RemoteSkillCatalog } from "./skills/catalog";
import { readTwilioSecret } from "./twilio/credentials";
import {
  createTwilioClient,
  TwilioConferences,
  TwilioConversations,
  TwilioConnectionMap,
  TwilioTaskRouter,
  TwilioTokens,
} from "./twilio/gateways";

/**
 * Arma la app con las implementaciones reales (Lambda y servidor local) a partir
 * de las variables de entorno, que en AWS incluyen las del secreto.
 */
export function bootstrap(raw: NodeJS.ProcessEnv): (req: HttpRequest) => Promise<HttpResponse> {
  const env = readEnv(raw);
  const secret = readTwilioSecret(raw);
  const client = createTwilioClient(secret);

  return createApp({
    sessions: new SessionCodec(env.AUTH0_SECRET),
    identity: new Auth0Login({
      domain: env.AUTH0_DOMAIN,
      clientId: env.AUTH0_CLIENT_ID,
      clientSecret: env.AUTH0_CLIENT_SECRET,
    }),
    directory: new Auth0Directory({
      domain: env.AUTH0_DOMAIN,
      clientId: env.AUTH0_M2M_CLIENT_ID,
      clientSecret: env.AUTH0_M2M_CLIENT_SECRET,
    }),
    taskRouter: new TwilioTaskRouter(client, secret.WORKSPACE_SID),
    tokens: new TwilioTokens(secret, env.TOKEN_TTL_SECONDS),
    connectionMap: new TwilioConnectionMap(client, secret.FLEX_AGENT_CONNECTION_SYNC_SERVICE_SID),
    skillCatalog: new RemoteSkillCatalog(skillCatalogUrl(env), secret.ACCOUNT_SID),
    conferences: new TwilioConferences(client),
    conversations: new TwilioConversations(client, secret.CONVERSATION_SERVICE_SID),
    interactions:
      env.URL_INTERACTION_PULL && env.AWS_API_KEY
        ? new AwsInteractionHistory(env.URL_INTERACTION_PULL, env.AWS_API_KEY)
        : null,
    settings: {
      appBaseUrl: env.APP_BASE_URL,
      defaultCompany: env.WORKERCOMPANY,
      offlineActivityName: env.OFFLINE_ACTIVITY_NAME,
      sessionTtlSeconds: env.SESSION_TTL_HOURS * 3600,
    },
  });
}
