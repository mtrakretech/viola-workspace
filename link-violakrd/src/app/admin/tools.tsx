"use client";
import { bioPath } from "@/lib/base-path";
import { confirmReplace } from "./confirmReplace";
import { useState } from "react";
import type { Profile } from "@/lib/defaults";
export default function Tools({ profile, replace }: { profile: Profile; replace: (p: Profile) => void }) {
  const [password, setPassword] = useState(""), [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState("");
  async function action(action: string) {
    try {
      const r = await fetch(bioPath("/api/admin/security"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, password, newPassword }) });
      const data = await r.json(); if (!r.ok) throw new Error(data.error);
      if (data.signInAgain) location.href = bioPath("/admin/login");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Request failed"); }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ format: "viola-profile", version: 1, profile }, null, 2)], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = "viola-profile.json"; a.click(); URL.revokeObjectURL(url);
  }
  async function restore(file?: File) {
    if (!file) return;
    try {
      if (file.size > 1048576) throw new Error("Backup exceeds 1 MB");
      const b = JSON.parse(await file.text());
      if (b.format !== "viola-profile" || b.version !== 1 || typeof b.profile?.title !== "string" || !Array.isArray(b.profile?.links) || !b.profile?.theme || !b.profile?.seo) throw new Error("Invalid backup");
      if (!await confirmReplace("Replace current profile settings? Export your current settings first. Uploaded files are not included.")) return;
      replace(b.profile); setMessage("Backup loaded. Wait for All changes saved.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Restore failed"); }
  }
  return <div className="panel settings-panel">
    <h2 data-ui-copy="copy-d1456749a4d6">Language & direction</h2><label className="form-field"><span data-ui-copy="copy-bb36f93ce32a">Public page language</span><select className="text-input" value={profile.language || "en"} onChange={e => replace({ ...profile, language: e.target.value as Profile["language"] })}><option value="en" data-ui-copy="copy-1c3c47d31ed1">English</option><option value="ckb" data-ui-copy="copy-964154e92c53">کوردی — Kurdish</option><option value="ar" data-ui-copy="copy-d37a0496c2da">العربية — Arabic</option></select></label><p data-ui-copy="copy-d0cc54ac78ea">Arabic/Kurdish use RTL. Enter translated copy in Profile and My links. No automatic translation.</p>
    <h2 data-ui-copy="copy-d0900cd52842">Backup & restore</h2><p data-ui-copy="copy-eaa378903fd7">Settings and links only. Uploaded files, analytics and credentials are excluded.</p><button className="save-button" onClick={download} data-ui-copy="copy-942105f8d086">Export profile</button><label className="form-field"><span data-ui-copy="copy-18e247e4abb8">Restore JSON</span><input type="file" accept=".json" onChange={e => void restore(e.target.files?.[0])} /></label>
    <h2 data-ui-copy="copy-b344fb68e76a">Account security</h2><label className="form-field"><span data-ui-copy="copy-f40088d24e4d">Current password</span><input className="text-input" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></label><label className="form-field"><span data-ui-copy="copy-a37e41709e27">New password (16–256 characters)</span><input className="text-input" type="password" autoComplete="new-password" value={newPassword} onChange={e => setNewPassword(e.target.value)} /></label><button className="save-button" onClick={() => void action("password")} data-ui-copy="copy-76f1132354d0">Change password</button>
    <p role="status">{message}</p>
  </div>;
}
