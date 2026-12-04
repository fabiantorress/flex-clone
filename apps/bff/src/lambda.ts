import { GetSecretValueCommand, SecretsManagerClient } from "@aws-sdk/client-secrets-manager";
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { bootstrap } from "./bootstrap";
import type { HttpRequest, HttpResponse } from "./http/types";

/**
 * En AWS, los secretos (Twilio, client secrets de Auth0, AUTH0_SECRET) están en
 * un secreto de Secrets Manager cuyo JSON usa los mismos nombres de variable.
 * SECRETS_ARN apunta a él; el resto llega como variables de la Lambda.
 */
async function load(): Promise<(req: HttpRequest) => Promise<HttpResponse>> {
  let secrets: Record<string, string> = {};
  if (process.env.SECRETS_ARN) {
    const result = await new SecretsManagerClient({}).send(
      new GetSecretValueCommand({ SecretId: process.env.SECRETS_ARN }),
    );
    secrets = JSON.parse(result.SecretString ?? "{}") as Record<string, string>;
  }
  return bootstrap({ ...process.env, ...secrets });
}

// Se arma una vez por contenedor.
let app: Promise<(req: HttpRequest) => Promise<HttpResponse>> | undefined;

export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> {
  app ??= load().catch((error) => {
    app = undefined; // reintentar en la próxima invocación
    throw error;
  });

  const body =
    event.body && event.isBase64Encoded
      ? Buffer.from(event.body, "base64").toString("utf8")
      : event.body;

  const headers: Record<string, string | undefined> = { ...event.headers };
  // En el payload v2 de API Gateway las cookies llegan aparte.
  if (event.cookies?.length) headers.cookie = event.cookies.join("; ");

  const res = await (
    await app
  )({
    method: event.requestContext.http.method,
    path: event.rawPath,
    headers,
    query: event.queryStringParameters ?? {},
    ...(body === undefined ? {} : { body }),
  });

  return {
    statusCode: res.status,
    headers: res.headers,
    ...(res.cookies?.length ? { cookies: res.cookies } : {}),
    body: res.body,
  };
}
