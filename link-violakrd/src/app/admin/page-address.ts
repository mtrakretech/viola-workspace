import { bioPath } from "@/lib/base-path";

/** The full public address visitors use: the configured site, else this server. */
export function pageAddress(slug: string, site = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "")) {
  const base = site || (typeof window === "undefined" ? "" : `${window.location.origin}${bioPath("")}`);
  return `${base}${slug === "default" ? "" : `/${slug}`}` || "/";
}
