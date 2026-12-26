import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { findByAddress } from "@/lib/profile";
import ProfileView, { profileMetadata, profileViewport } from "../../profile-view";

/** A page by its short address: the relay asks for /at/zofia when somebody opens zofia.violakrd.com. */
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ name: string }> };
const load = cache((name: string) => findByAddress(name));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await load((await params).name);
  return page ? profileMetadata(page.profile, page.slug) : {};
}

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const page = await load((await params).name);
  return page ? profileViewport(page.profile) : {};
}

export default async function AddressPage({ params }: Props) {
  const page = await load((await params).name);
  if (!page) notFound();
  return <ProfileView p={page.profile} slug={page.slug} />;
}
