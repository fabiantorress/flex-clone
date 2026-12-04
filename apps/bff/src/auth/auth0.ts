import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import type { IdentityProvider, LoginRequest, UserDirectory } from "../ports";
import type { Auth0User } from "./profile";

const base64url = (bytes: Buffer) => bytes.toString("base64url");

/**
 * Login con Auth0 como Regular Web Application (el mismo modelo que
 * `customer-360`): authorization code + PKCE, con el client secret en el servidor.
 */
export class Auth0Login implements IdentityProvider {
  private readonly jwks;

  constructor(
    private readonly options: { domain: string; clientId: string; clientSecret: string },
  ) {
    this.jwks = createRemoteJWKSet(new URL(`https://${options.domain}/.well-known/jwks.json`));
  }

  newLoginRequest(redirectUri: string): LoginRequest {
    const state = base64url(randomBytes(16));
    const nonce = base64url(randomBytes(16));
    const verifier = base64url(randomBytes(32));
    const challenge = base64url(createHash("sha256").update(verifier).digest());

    const url = new URL(`https://${this.options.domain}/authorize`);
    url.search = new URLSearchParams({
      response_type: "code",
      client_id: this.options.clientId,
      redirect_uri: redirectUri,
      scope: "openid profile email",
      state,
      nonce,
      code_challenge: challenge,
      code_challenge_method: "S256",
    }).toString();

    return { url: url.href, state, nonce, verifier };
  }

  async completeLogin(input: {
    code: string;
    verifier: string;
    nonce: string;
    redirectUri: string;
  }): Promise<{ sub: string }> {
    const response = await fetch(`https://${this.options.domain}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grant_type: "authorization_code",
        client_id: this.options.clientId,
        client_secret: this.options.clientSecret,
        code: input.code,
        code_verifier: input.verifier,
        redirect_uri: input.redirectUri,
      }),
    });
    if (!response.ok) {
      throw new Error(`Auth0 rechazó el código de login (HTTP ${response.status})`);
    }
    const { id_token: idToken } = (await response.json()) as { id_token?: string };
    if (!idToken) throw new Error("Auth0 no devolvió id_token");

    const { payload } = await jwtVerify(idToken, this.jwks, {
      issuer: `https://${this.options.domain}/`,
      audience: this.options.clientId,
    });
    if (payload.nonce !== input.nonce) throw new Error("El nonce del login no coincide");
    if (!payload.sub) throw new Error("El id_token no trae sub");
    return { sub: payload.sub };
  }

  logoutUrl(returnTo: string): string {
    const url = new URL(`https://${this.options.domain}/v2/logout`);
    url.search = new URLSearchParams({ client_id: this.options.clientId, returnTo }).toString();
    return url.href;
  }
}

/**
 * Lee usuarios con la Management API usando la aplicación Machine-to-Machine
 * que ya usa el serverless `auth0` (la misma de `list-users`).
 */
export class Auth0Directory implements UserDirectory {
  private token: { value: string; expiresAt: number } | undefined;

  constructor(
    private readonly options: { domain: string; clientId: string; clientSecret: string },
  ) {}

  async getUser(sub: string): Promise<Auth0User> {
    const response = await fetch(
      `https://${this.options.domain}/api/v2/users/${encodeURIComponent(sub)}?fields=user_id,email,name,app_metadata&include_fields=true`,
      { headers: { Authorization: `Bearer ${await this.accessToken()}` } },
    );
    if (response.status === 401) this.token = undefined;
    if (!response.ok) {
      throw new Error(`La Management API de Auth0 respondió HTTP ${response.status}`);
    }
    return (await response.json()) as Auth0User;
  }

  private async accessToken(): Promise<string> {
    if (this.token && this.token.expiresAt > Date.now() + 60_000) return this.token.value;
    const response = await fetch(`https://${this.options.domain}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grant_type: "client_credentials",
        client_id: this.options.clientId,
        client_secret: this.options.clientSecret,
        audience: `https://${this.options.domain}/api/v2/`,
      }),
    });
    if (!response.ok) {
      throw new Error(`No se pudo obtener el token de la Management API (HTTP ${response.status})`);
    }
    const body = (await response.json()) as { access_token: string; expires_in: number };
    this.token = { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 };
    return body.access_token;
  }
}
