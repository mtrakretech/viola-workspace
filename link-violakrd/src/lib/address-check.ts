import "server-only";
import { lookup } from "node:dns/promises";
import { addressHost } from "./address";

/** ready: shows Bio pages. taken: another website answers there. waiting: not set up yet, or its certificate is still being made. */
export async function checkAddress(name: string): Promise<"ready" | "taken" | "waiting"> {
  const host = addressHost(name);
  if (!await lookup(host).catch(() => null)) return "waiting";
  try {
    const response = await fetch(`https://${host}/viola-bio-check`, { cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8000) });
    if (response.ok && (await response.text()).trim() === "viola-bio") return "ready";
    // The host's own error pages mean "not finished", a real answer means another site.
    return response.status >= 500 ? "waiting" : "taken";
  } catch { return "waiting"; }
}
