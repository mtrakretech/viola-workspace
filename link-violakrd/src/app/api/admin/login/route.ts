import { NextResponse } from "next/server";
import { createHmac } from "node:crypto";
import { security, sessionValue, verifyPassword } from "@/lib/security";
import { ADMIN_COOKIE, adminCookieOptions, clearLoginFailures, loginBlocked, passwordMatches, recordLoginFailure } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (process.env.WORKSPACE_SESSION_URL) return NextResponse.json({ error: "Managed by Workspace" }, { status: 403 });
  const pass = process.env.ADMIN_PASSWORD;
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!pass || !secret) return NextResponse.json({ error: "Admin environment is not configured." }, { status: 503 });

  const gate = loginBlocked(req);
  if (gate.blocked) {
    return NextResponse.json(
      { error: `Too many failed sign-in attempts. Try again in ${gate.retryInMinutes} minute${gate.retryInMinutes === 1 ? "" : "s"}.` },
      { status: 429, headers: { "Retry-After": String(gate.retryInMinutes * 60) } },
    );
  }

  const input: unknown = await req.json().catch(() => null);
  const password = input && typeof input === "object" && "password" in input ? input.password : "";
  const state = await security();
  if (!(state.password_hash ? verifyPassword(password, state.password_hash) : passwordMatches(password, pass))) {
    const penalty = recordLoginFailure(req);
    if (penalty.blocked) {
      return NextResponse.json(
        { error: `Too many failed sign-in attempts. Locked for ${penalty.retryInMinutes} minutes.` },
        { status: 429, headers: { "Retry-After": String(penalty.retryInMinutes * 60) } },
      );
    }
    return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
  }

  clearLoginFailures(req);
  const value = sessionValue(state);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_COOKIE, value, { ...adminCookieOptions(req), maxAge: 60 * 60 * 24 * 7 });
  return response;
}
