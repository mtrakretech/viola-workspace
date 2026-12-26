import { bioPath } from "@/lib/base-path";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./profile-layouts.css";

const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

/**
 * Fallback metadata only. The public page supplies its own title, description
 * and share image from the profile, so these values exist purely to satisfy
 * routes that have no profile of their own (/admin, error pages).
 *
 * Deliberately unbranded. A name here leaks into the browser tab and into link
 * previews for every route that does not override it, so it must not claim to
 * be a specific business.
 */
export const metadata: Metadata = {
  // Declared here so social image URLs on every route resolve to an absolute
  // URL. Without it Next falls back to localhost and warns at build time.
  metadataBase: new URL(site),
  title: "Links",
  description: "All links in one place.",
  // Icons come from the generated app/icon.tsx convention, plus the literal
  // public/favicon.ico for browsers that request that path directly.
  icons: { icon: [bioPath("/favicon.ico"), bioPath("/icon.svg")] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}