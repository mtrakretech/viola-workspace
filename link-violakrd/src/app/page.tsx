import type { Metadata, Viewport } from "next";
import { getProfile } from "@/lib/profile";
import ProfileView, { profileMetadata, profileViewport } from "./profile-view";

/**
 * The profile is read straight from MySQL. Without this the route is
 * prerendered at build time and every later admin edit is silently invisible
 * on the deployed site.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> { return profileMetadata(await getProfile(), "default"); }
export async function generateViewport(): Promise<Viewport> { return profileViewport(await getProfile()); }

export default async function Home() {
  return <ProfileView p={await getProfile()} slug="default" />;
}
