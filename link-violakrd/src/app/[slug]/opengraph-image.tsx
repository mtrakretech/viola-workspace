import { notFound } from "next/navigation";
import { findProfile, profileKey, DEFAULT_PROFILE } from "@/lib/profile";
import { renderShareCard } from "@/lib/share-card";

export const runtime = "nodejs";
export const alt = "Link preview";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function ClientShareImage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = profileKey((await params).slug);
  const profile = slug && slug !== DEFAULT_PROFILE ? await findProfile(slug) : null;
  if (!profile) notFound();
  return renderShareCard(profile);
}
