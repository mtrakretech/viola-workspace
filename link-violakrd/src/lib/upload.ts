import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { sameRequestOrigin } from "./request-origin";
import { ADMIN_COOKIE } from "@/lib/session";
import { security, sessionValue } from "./security";

/**
 * Uploaded assets are written *outside* `public/` and served by the
 * `/uploads/[...path]` route handler.
 *
 * This is deliberate. Next.js copies `public/` into the build output when you
 * run `next build`, so anything uploaded afterwards 404s in production even
 * though it is on disk. Serving from a plain directory keeps uploads working
 * regardless of when they happened.
 *
 * On shared hosts the app directory is also often replaced on redeploy, so
 * UPLOAD_DIR can point somewhere persistent (e.g. outside the app root).
 * Stored profile JSON only ever references the public `/uploads/...` URL, so
 * moving the files around does not require touching the database.
 *
 * The `turbopackIgnore` markers matter: uploads are created at *runtime* and
 * never exist during a build, so file tracing must not follow these paths.
 * Without them Turbopack traces the whole project into the server output,
 * which bloats the deploy and can breach host size limits.
 */
export const uploadRoot = () =>
  path.resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "uploads"));

export const publicUploadUrl = (bucket: string, filename: string) => `/uploads/${bucket}/${filename}`;

export const uploadBucketPath = (bucket: string) =>
  path.join(/* turbopackIgnore: true */ uploadRoot(), bucket);

export async function writeUpload(bucket: string, filename: string, bytes: Buffer): Promise<void> {
  const directory = uploadBucketPath(bucket);
  await mkdir(directory, { recursive: true });
  // Random name + "wx" makes this collision-proof and refuses to overwrite.
  await writeFile(path.join(/* turbopackIgnore: true */ directory, filename), bytes, { flag: "wx" });
}

export const uploadName = (extension: string) => `${randomUUID()}.${extension}`;

/** Super admins and managers. The Workspace shows the Bio Link card to the same people (src/lib/workspace-access.ts). */
export const mayEdit = (user: { accountType?: string; roles?: unknown } | null | undefined): boolean =>
  user?.accountType === "super-admin" || (user?.accountType !== "client" && Array.isArray(user?.roles) && user.roles.includes("manager"));

/** Opening a page asks several times within a moment. Only a yes is remembered, only for reading: a change always asks again. */
const known = new Map<string, number>();
const KNOWN_MS = 20_000;

/** Is this someone who may edit Bio pages? Give the request for anything that changes something. */
export async function adminAuthorized(request?: Request): Promise<boolean> {
  if (process.env.WORKSPACE_SESSION_URL) {
    try {
      const { headers } = await import("next/headers");
      const incoming = await headers();
      const origin = incoming.get("origin");
      if (request && !sameRequestOrigin(origin, request.url, incoming.get("host"), process.env.WORKSPACE_PUBLIC_ORIGIN)) return false;
      const cookie = incoming.get("cookie") || "";
      const key = createHash("sha256").update(cookie).digest("base64");
      if (!request && (known.get(key) ?? 0) > Date.now()) return true;
      const response = await fetch(process.env.WORKSPACE_SESSION_URL, {
        headers: { cookie, accept: "application/json" },
        cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
      });
      const allowed = response.ok && mayEdit((await response.json()).user);
      for (const [old, until] of known) if (until < Date.now()) known.delete(old);
      if (allowed) known.set(key, Date.now() + KNOWN_MS); else known.delete(key);
      return allowed;
    } catch { return false; }
  }
  const password = process.env.ADMIN_PASSWORD;
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!password || !secret) return false;
  const { cookies } = await import("next/headers");
  const provided = (await cookies()).get(ADMIN_COOKIE)?.value || "";
  const expected = sessionValue(await security());
  return /^[a-f0-9]{64}$/.test(provided) && timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
}
