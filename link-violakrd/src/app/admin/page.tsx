import { redirect } from "next/navigation";
import { getProfile } from "@/lib/profile";
import AdminEditor from "./editor";
import { adminAuthorized } from "@/lib/upload";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!process.env.WORKSPACE_SESSION_URL && (!process.env.ADMIN_PASSWORD || !process.env.ADMIN_SESSION_SECRET)) {
    return <main className="login-page"><section className="login-box"><h1 data-ui-copy="copy-b29a331c5aed">Admin setup needed</h1><p data-ui-copy="copy-a35bbc14feb4">Set ADMIN_PASSWORD and ADMIN_SESSION_SECRET in your environment, then restart the app.</p></section></main>;
  }
  if (!await adminAuthorized()) {
    if (process.env.WORKSPACE_SESSION_URL) return <main>Workspace super administrator access required.</main>;
    redirect("/admin/login");
  }
  return <AdminEditor initial={await getProfile()} />;
}
