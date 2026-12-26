import { redirect } from "next/navigation";
import { findProfile, listProfiles, profileKey } from "@/lib/profile";
import AdminEditor from "./editor";
import ClientList from "./clients";
import { adminAuthorized } from "@/lib/upload";

export const dynamic = "force-dynamic";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ profile?: string }> }) {
  if (!process.env.WORKSPACE_SESSION_URL && (!process.env.ADMIN_PASSWORD || !process.env.ADMIN_SESSION_SECRET)) {
    return <main className="login-page"><section className="login-box"><h1 data-ui-copy="copy-b29a331c5aed">Admin setup needed</h1><p data-ui-copy="copy-a35bbc14feb4">Set ADMIN_PASSWORD and ADMIN_SESSION_SECRET in your environment, then restart the app.</p></section></main>;
  }
  // The list is read while the Workspace is still asked who this is; it is only used after a yes.
  const requested = (await searchParams).profile;
  const pages = requested ? null : listProfiles();
  pages?.catch(() => {});
  if (!await adminAuthorized()) {
    if (process.env.WORKSPACE_SESSION_URL) return <main>Only super admins and managers can open Bio Link.</main>;
    redirect("/admin/login");
  }

  if (requested) {
    const slug = profileKey(requested);
    const profile = slug ? await findProfile(slug) : null;
    if (!profile) redirect("/admin");
    return <AdminEditor key={slug} initial={profile} slug={slug} />;
  }
  return <ClientList initial={await pages!} site={(process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "")} />;
}
