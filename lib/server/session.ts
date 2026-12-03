import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * GraphX's own login session, issued after Subspace OTP verification.
 * The cookie holds a small HMAC-signed payload (no Subspace token), so it
 * can't be forged without GraphX's session secret.
 */

export const SESSION_COOKIE = "gx_session";
const MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export type Session = {
  uid: string;
  phone: string;
  name: string | null;
  email: string | null;
  /** Expiry, unix seconds. */
  exp: number;
};

let cachedSecret: Buffer | null = null;

export class SessionConfigError extends Error {}

/**
 * GRAPHX_SESSION_SECRET, or (locally) a random secret kept in
 * .data/session-secret. On Vercel the env var is required: the filesystem is
 * read-only and every server instance must share the same secret.
 */
function secret(): Buffer {
  if (cachedSecret) return cachedSecret;
  const fromEnv = process.env.GRAPHX_SESSION_SECRET?.trim();
  if (fromEnv) return (cachedSecret = Buffer.from(fromEnv));
  if (process.env.VERCEL) {
    throw new SessionConfigError(
      "GRAPHX_SESSION_SECRET is not set. Add it in Vercel → Settings → Environment Variables, then redeploy.",
    );
  }

  const file = path.join(process.cwd(), ".data", "session-secret");
  try {
    cachedSecret = Buffer.from(readFileSync(file, "utf8").trim());
  } catch {
    mkdirSync(path.dirname(file), { recursive: true });
    const fresh = randomBytes(32).toString("hex");
    writeFileSync(file, fresh, { mode: 0o600 });
    cachedSecret = Buffer.from(fresh);
  }
  return cachedSecret;
}

const sign = (payload: string) =>
  createHmac("sha256", secret()).update(payload).digest("base64url");

export function createSession(
  user: Omit<Session, "exp">,
  expiresAt?: number | null,
): { value: string; maxAge: number } {
  const now = Math.floor(Date.now() / 1000);
  const exp = Math.min(expiresAt && expiresAt > now ? expiresAt : Infinity, now + MAX_AGE_SECONDS);
  const payload = Buffer.from(JSON.stringify({ ...user, exp })).toString("base64url");
  return { value: `${payload}.${sign(payload)}`, maxAge: exp - now };
}

export function readSession(value: string | undefined | null): Session | null {
  if (!value) return null;
  const [payload, signature] = value.split(".");
  if (!payload || !signature) return null;

  let expected: Buffer;
  try {
    expected = Buffer.from(sign(payload));
  } catch {
    return null;
  }
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Session;
    if (typeof session.uid !== "string" || typeof session.exp !== "number") return null;
    return session.exp > Date.now() / 1000 ? session : null;
  } catch {
    return null;
  }
}
