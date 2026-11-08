import { NextResponse } from "next/server";
import { adminAuthorized } from "@/lib/upload";
import { getStats } from "@/lib/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!await adminAuthorized()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const days = new URL(request.url).searchParams.get("days") ?? "30";

  try {
    const stats = await getStats(Number(days));
    return NextResponse.json(stats);
  } catch (error) {
    const missingTable = typeof error === "object" && error !== null && (error as { code?: string }).code === "ER_NO_SUCH_TABLE";
    return NextResponse.json(
      { error: missingTable ? "Analytics is not installed yet. Run db/analytics.sql." : "Could not load analytics." },
      { status: missingTable ? 503 : 500 },
    );
  }
}
