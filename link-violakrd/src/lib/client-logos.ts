import { headers } from "next/headers";
import { brandColors, type BrandColors } from "./brand";

/**
 * The Workspace's own client list, read with the visitor's session, so a page
 * can use a client's name, logo and brand colours without typing them again.
 */
export type WorkspaceClient = { id: string; name: string; logo: string; colors: BrandColors | null; /** People who can sign in for this client. */ accounts?: number };

const sessionPath = "/workspace/session";
const logoPath = /\/storage\/(clients\/(?:display\/)?[a-zA-Z0-9._-]+\.(?:png|jpe?g|webp))$/i;
const maxSize = 12 * 1024 * 1024;

/** Address of the Calendar backend, or "" when Bio runs without the Workspace. */
function backend() {
  const session = process.env.WORKSPACE_SESSION_URL || "";
  return session.endsWith(sessionPath) ? session.slice(0, -sessionPath.length) : "";
}

/** Did the Calendar itself send this request? Its ticket works once. */
export async function calendarTicket(ticket: string | null): Promise<boolean> {
  if (!ticket || !/^[A-Za-z0-9]{48}$/.test(ticket) || !backend()) return false;
  const response = await fetch(`${backend()}/workspace/bio-summary/ticket`, { headers: { "x-bio-ticket": ticket, accept: "application/json" }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000) }).catch(() => null);
  return response?.status === 204;
}

type Row = { id: string; name: string; logo: string | null; colors?: { main?: string; accent?: string }; accounts?: number };
export async function workspaceClients(): Promise<WorkspaceClient[]> {
  const base = backend();
  if (!base) return [];
  const response = await fetch(`${base}/workspace/clients?for=bio`, {
    headers: { cookie: (await headers()).get("cookie") || "", accept: "application/json" },
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Client list answered ${response.status}`);
  const { clients } = await response.json() as { clients: Row[] };
  return clients.map(client => ({
    id: client.id, name: client.name,
    logo: client.logo && logoPath.test(client.logo) ? client.logo : "",
    colors: brandColors(client.colors?.main, client.colors?.accent),
    accounts: client.accounts,
  }));
}

/** The logo's file. The list links to a 256px copy; the original is tried first. */
export async function clientLogoFile(id: string): Promise<{ bytes: ArrayBuffer; type: string } | null> {
  const logo = (await workspaceClients()).find(client => client.id === id)?.logo.match(logoPath)?.[1];
  if (!logo) return null;
  const original = logo.replace(/^clients\/display\/(.+)\.png$/i, "clients/$1");
  for (const file of new Set([original, logo])) {
    // Only ever the backend's own logo folder: the path is checked above.
    const response = await fetch(`${backend()}/storage/${file}`, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000) }).catch(() => null);
    const type = response?.headers.get("content-type")?.split(";")[0] ?? "";
    if (!response?.ok || !/^image\/(png|jpeg|webp)$/.test(type) || Number(response.headers.get("content-length")) > maxSize) continue;
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength <= maxSize) return { bytes, type };
  }
  return null;
}
