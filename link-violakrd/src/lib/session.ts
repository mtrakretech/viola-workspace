import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Cookie hardening must follow the *request* scheme, not NODE_ENV.
 * Tying it to NODE_ENV marks the cookie `Secure` on any production build, and
 * a browser then silently refuses to send it over plain HTTP — which is
 * exactly the state of a freshly deployed shared-hosting domain before its
 * SSL certificate is active. The admin would appear to log in and then fail on
 * every save.
 */
export const ADMIN_COOKIE = "bio-shex-admin";

export function isSecureRequest(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0]?.trim() === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

export const adminCookieOptions = (request: Request) => ({
  httpOnly: true,
  sameSite: "strict" as const,
  secure: isSecureRequest(request),
  path: "/",
});

/* ------------------------------------------------------------------ *
 * Login throttling
 *
 * Shared-hosting IPs are scanned continuously, and a single password is the
 * only thing protecting the admin. This is in-memory on purpose: it needs no
 * schema change and no cleanup job. On a single Node process (which is what
 * shared hosting gives you) it is exactly right. Behind multiple instances,
 * swap the store for Redis or a DB table.
 * ------------------------------------------------------------------ */

const MAX_ATTEMPTS = 8;
const WINDOW_MS = 10 * 60 * 1000;
const BLOCK_MS = 15 * 60 * 1000;

type Bucket = { failures: number[]; blockedUntil: number };
const buckets = new Map<string, Bucket>();

/** Keep the map from growing without bound on a long-running process. */
function sweep(now: number) {
  if (buckets.size < 512) return;
  for (const [key, bucket] of buckets) {
    if (bucket.blockedUntil < now && bucket.failures.every(at => now - at > WINDOW_MS)) {
      buckets.delete(key);
    }
  }
}

const clientKey = (request: Request) => {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
  return ip.slice(0, 64);
};

export function loginBlocked(request: Request): { blocked: boolean; retryInMinutes: number } {
  const now = Date.now();
  sweep(now);
  const bucket = buckets.get(clientKey(request));
  if (!bucket) return { blocked: false, retryInMinutes: 0 };
  if (bucket.blockedUntil > now) {
    return { blocked: true, retryInMinutes: Math.max(1, Math.ceil((bucket.blockedUntil - now) / 60000)) };
  }
  return { blocked: false, retryInMinutes: 0 };
}

/** Call after a failed attempt. Returns whether the caller is now blocked. */
export function recordLoginFailure(request: Request): { blocked: boolean; retryInMinutes: number } {
  const now = Date.now();
  const key = clientKey(request);
  const bucket = buckets.get(key) ?? { failures: [], blockedUntil: 0 };
  bucket.failures = bucket.failures.filter(at => now - at < WINDOW_MS);
  bucket.failures.push(now);
  if (bucket.failures.length >= MAX_ATTEMPTS) {
    bucket.blockedUntil = now + BLOCK_MS;
  }
  buckets.set(key, bucket);
  return bucket.blockedUntil > now
    ? { blocked: true, retryInMinutes: Math.ceil(BLOCK_MS / 60000) }
    : { blocked: false, retryInMinutes: 0 };
}

export function clearLoginFailures(request: Request) {
  buckets.delete(clientKey(request));
}

/** Constant-time password comparison that does not leak length via early exit. */
export function passwordMatches(provided: unknown, expected: string): boolean {
  const a = Buffer.from(String(provided ?? ""));
  const b = Buffer.from(expected);
  // Hash first so differing lengths still compare a fixed-size buffer.
  const ha = createHmac("sha256", "bio-shex").update(a).digest();
  const hb = createHmac("sha256", "bio-shex").update(b).digest();
  return timingSafeEqual(ha, hb) && a.length === b.length;
}
