import { NextResponse } from "next/server";
import { adminAuthorized } from "@/lib/upload";
import { getPool } from "@/lib/db";
import { hashPassword, security, verifyPassword } from "@/lib/security";
import { passwordMatches, loginBlocked, recordLoginFailure } from "@/lib/session";

export async function POST(request: Request) {
  if (process.env.WORKSPACE_SESSION_URL) return NextResponse.json({ error: "Managed by Workspace" }, { status: 403 });
  if (!await adminAuthorized()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (loginBlocked(request).blocked) return NextResponse.json({ error: "Too many attempts. Try later." }, { status: 429 });
  const body = await request.json().catch(() => null);
  if (!body || body.action !== "password") return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const state = await security();
  if (!(state.password_hash ? verifyPassword(body.password, state.password_hash) : passwordMatches(body.password, process.env.ADMIN_PASSWORD!))) {
    recordLoginFailure(request);
    return NextResponse.json({ error: "Incorrect password" }, { status: 403 });
  }
  if (typeof body.newPassword !== "string" || body.newPassword.length < 16 || body.newPassword.length > 256) return NextResponse.json({ error: "Use 16–256 characters" }, { status: 400 });
  await getPool().execute("UPDATE admin_security SET password_hash=?, version=version+1 WHERE id=1", [hashPassword(body.newPassword)]);
  return NextResponse.json({ ok: true, signInAgain: true });
}
