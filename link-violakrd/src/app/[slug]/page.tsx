import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { findProfile, profileKey, DEFAULT_PROFILE } from "@/lib/profile";
import ProfileView, { profileMetadata, profileViewport } from "../profile-view";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

/** One DB read per request, shared by metadata, viewport and the page. */
const load = cache(async (raw: string) => {
  const slug = profileKey(decodeURIComponent(raw));
  // "/default" must not become a second copy of the agency page.
  if (!slug || slug === DEFAULT_PROFILE) return null;
  const profile = await findProfile(slug);
  return profile ? { slug, profile } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await load((await params).slug);
  return page ? profileMetadata(page.profile, page.slug) : {};
}

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const page = await load((await params).slug);
  return page ? profileViewport(page.profile) : {};
}

export default async function ClientPage({ params }: Props) {
  const page = await load((await params).slug);
  if (!page) notFound();
  return <ProfileView p={page.profile} slug={page.slug} />;
}
