import { NextResponse } from "next/server";
import { readdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { getPool } from "@/lib/db";
import { adminAuthorized, uploadRoot } from "@/lib/upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const buckets = ["media", "fonts"];

/**
 * Deletes uploads that nothing references any more.
 *
 * Every re-upload leaves the previous file behind, so a profile edited a few
 * hundred times quietly accumulates tens of megabytes of dead weight. This is
 * a manual, admin-triggered sweep rather than a background job: shared hosting
 * gives you no reliable cron, and you should never lose an asset by accident.
 *
 * Nothing is deleted unless it is unreferenced AND older than 24 hours, so a
 * just-uploaded file is never caught by a race with the save that stores it.
 */
export async function POST(request: Request) {
  if (!await adminAuthorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const confirmed = body !== null && typeof body === "object" && body.confirm === true;
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;

  // Collect the filenames still referenced by ANY stored page (agency and every client).
  let referenced = new Set<string>();
  try {
    const pool = getPool();
    const [rows] = await pool.query<import("mysql2").RowDataPacket[]>("SELECT profile_data FROM profiles");
    if (!rows.length) throw new Error("Missing profile");
    // Any unreadable page aborts the cleanup: its files must not be deleted.
    const profiles = rows.map(row => typeof row.profile_data === "string" ? JSON.parse(row.profile_data) : row.profile_data);
    if (profiles.some(profile => !profile || typeof profile !== "object")) throw new Error("Unreadable profile");
    const collect = (value: unknown) => {
      if (typeof value !== "string") return;
      const match = /^\/uploads\/(?:media|fonts)\/([A-Za-z0-9._-]+)$/.exec(value.trim());
      if (match) referenced.add(match[1]);
    };
    const walk = (node: unknown) => {
      if (typeof node === "string") return collect(node);
      if (Array.isArray(node)) return node.forEach(walk);
      if (node && typeof node === "object") return Object.values(node).forEach(walk);
    };
    profiles.forEach(walk);
  } catch {
    // If the profile cannot be read, delete nothing. Losing assets is worse
    // than leaving some clutter behind.
    return NextResponse.json({ error: "Could not read the profile, so nothing was deleted." }, { status: 503 });
  }

  const removed: string[] = [];
  const skipped: string[] = [];
  let candidates = 0;

  for (const bucket of buckets) {
    // turbopackIgnore: uploads are runtime files that never exist during a
    // build, so file tracing must not follow them.
    const directory = path.join(/* turbopackIgnore: true */ uploadRoot(), bucket);
    let entries: string[];
    try { entries = await readdir(/* turbopackIgnore: true */ directory); }
    catch { continue; }

    for (const entry of entries) {
      if (entry === ".gitkeep") continue;
      if (referenced.has(entry)) continue;
      const full = path.join(/* turbopackIgnore: true */ directory, entry);
      try {
        const info = await stat(/* turbopackIgnore: true */ full);
        if (!info.isFile()) continue;
        candidates += 1;
        if (info.mtimeMs > cutoff) { skipped.push(`${bucket}/${entry}`); continue; }
        if (!confirmed) continue;
        await unlink(full);
        removed.push(`${bucket}/${entry}`);
      } catch {
        // A file we cannot stat or delete is simply left alone.
      }
    }
  }

  return NextResponse.json({
    referenced: referenced.size,
    removed,
    pending: skipped,
    candidates,
    message: removed.length
      ? `Removed ${removed.length} unused file(s).`
      : confirmed
        ? "Nothing to remove."
        : `${candidates} unreferenced file(s) found. Re-send with confirm: true to delete them.`,
  });
}
