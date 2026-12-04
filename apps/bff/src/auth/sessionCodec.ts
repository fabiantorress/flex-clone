import { createHash } from "node:crypto";
import { EncryptJWT, jwtDecrypt, type JWTPayload } from "jose";

/**
 * Cifra y descifra el contenido de las cookies (sesión y login en curso) con
 * una clave derivada de AUTH0_SECRET, como hace el SDK de Auth0 en
 * `customer-360`. Si alguien modifica la cookie o expiró, `unseal` devuelve null.
 */
export class SessionCodec {
  private readonly key: Uint8Array;

  constructor(
    secret: string,
    private readonly now: () => Date = () => new Date(),
  ) {
    if (secret.length < 32) throw new Error("AUTH0_SECRET debe tener al menos 32 caracteres");
    this.key = createHash("sha256").update(secret).digest();
  }

  async seal(payload: Record<string, unknown>, expiresAt: Date): Promise<string> {
    return new EncryptJWT(payload as JWTPayload)
      .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
      .setIssuedAt(Math.floor(this.now().getTime() / 1000))
      .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
      .encrypt(this.key);
  }

  async unseal<T>(token: string | undefined): Promise<(T & { exp: number }) | null> {
    if (!token) return null;
    try {
      const { payload } = await jwtDecrypt(token, this.key, { currentDate: this.now() });
      return payload as T & { exp: number };
    } catch {
      return null;
    }
  }
}
