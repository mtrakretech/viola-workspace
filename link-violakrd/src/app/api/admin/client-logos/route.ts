import { NextResponse } from "next/server";
import { clientLogoFile, workspaceClients } from "@/lib/client-logos";
import { bioPath } from "@/lib/base-path";
import { adminAuthorized } from "@/lib/upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET: the active clients with logo and brand colours. GET ?id=: that client's logo file. */
export async function GET(request: Request) {
  if (!await adminAuthorized()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id");
  try {
    // The Calendar's logo addresses work only where it shares Bio's address (live); elsewhere this route serves them.
    if (id === null) return NextResponse.json({ clients: (await workspaceClients()).map(client => !client.logo || process.env.WORKSPACE_PUBLIC_ORIGIN ? client : { ...client, logo: bioPath(`/api/admin/client-logos?id=${encodeURIComponent(client.id)}`) }) }, { headers: { "cache-control": "no-store" } });
    const file = await clientLogoFile(id);
    if (!file) return NextResponse.json({ error: "This client's logo could not be found." }, { status: 404 });
    return new NextResponse(file.bytes, { headers: { "content-type": file.type, "x-content-type-options": "nosniff", "cache-control": "private, max-age=300" } });
  } catch (error) {
    console.error("client-logos", error);
    return NextResponse.json({ error: "Could not load the client logos. Try again." }, { status: 502 });
  }
}
