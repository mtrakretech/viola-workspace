import { headers } from "next/headers";

/**
 * The Workspace's own client list, read with the visitor's session, so a page
 * can use a client's logo without anyone uploading it again.
 */
export type ClientLogo = { id: string; name: string; logo: string };

const sessionPath = "/workspace/session";
const logoPath = /\/storage\/(clients\/(?:display\/)?[a-zA-Z0-9._-]+\.(?:png|jpe?g|webp))$/i;
const maxSize = 12 * 1024 * 1024;

/** Address of the Calendar backend, or "" when Bio runs without the Workspace. */
function backend() {
  const session = process.env.WORKSPACE_SESSION_URL || "";
  return session.endsWith(sessionPath) ? session.slice(0, -sessionPath.length) : "";
}

export async function clientLogos(): Promise<ClientLogo[]> {
  const base = backend();
  if (!base) return [];
  const response = await fetch(`${base}/workspace/clients`, {
    headers: { cookie: (await headers()).get("cookie") || "", accept: "application/json" },
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Client list answered ${response.status}`);
  const { clients } = await response.json() as { clients: { id: string; name: string; logo: string | null }[] };
  return clients.filter(client => client.logo && logoPath.test(client.logo)).map(client => ({ id: client.id, name: client.name, logo: client.logo! }));
}

/** The logo's file. The list links to a 256px copy; the original is tried first. */
export async function clientLogoFile(id: string): Promise<{ bytes: ArrayBuffer; type: string } | null> {
  const logo = (await clientLogos()).find(client => client.id === id)?.logo.match(logoPath)?.[1];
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
