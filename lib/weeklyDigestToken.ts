import { createHmac, timingSafeEqual } from "node:crypto";

const DEFAULT_SITE_URL = "https://ameelai.com";
const SIGNING_PREFIX = "weekly-digest-unsubscribe:";

export function getSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.NEXTAUTH_URL?.trim() ||
    DEFAULT_SITE_URL;

  return raw.replace(/\/+$/, "");
}

function getSigningSecret(): string | null {
  return (
    process.env.UNSUBSCRIBE_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim() ||
    null
  );
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`${SIGNING_PREFIX}${payload}`)
    .digest("base64url");
}

/**
 * Creates a stateless, signed unsubscribe token. There is no database table for
 * these because the signature itself proves the link came from us, and the user
 * id is the only thing the route needs to flip `weeklyDigestEnabled` off.
 */
export function createUnsubscribeToken(userId: string): string {
  const secret = getSigningSecret();
  if (!secret) {
    throw new Error(
      "Cannot sign unsubscribe links: set UNSUBSCRIBE_SECRET, CRON_SECRET, or NEXTAUTH_SECRET.",
    );
  }

  const payload = Buffer.from(userId, "utf8").toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

export function verifyUnsubscribeToken(token: string): string | null {
  const secret = getSigningSecret();
  if (!secret) return null;

  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  const expected = sign(payload, secret);
  const providedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  if (
    providedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return null;
  }

  const userId = Buffer.from(payload, "base64url").toString("utf8").trim();
  return userId || null;
}
