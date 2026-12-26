import { ownAddress, type PageAddress } from "@/lib/address";
import { bioPath } from "@/lib/base-path";

/** The full public address visitors use: the page's short address when it works, else the configured site, else this server. */
export function pageAddress(slug: string, site = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, ""), address?: PageAddress) {
  const base = site || (typeof window === "undefined" ? "" : `${window.location.origin}${bioPath("")}`);
  return ownAddress(address) || `${base}${slug === "default" ? "" : `/${slug}`}` || "/";
}
