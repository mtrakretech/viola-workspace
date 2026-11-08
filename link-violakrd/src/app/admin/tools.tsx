"use client";
import { useState } from "react";
import type { Profile } from "@/lib/defaults";
export default function Tools({ profile, replace }: { profile: Profile; replace: (p: Profile) => void }) {
  const [password, setPassword] = useState(""), [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState("");
  async function action(action: string) {
    try {
      const r = await fetch("/api/admin/security", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, password, newPassword }) });
      const data = await r.json(); if (!r.ok) throw new Error(data.error);
      if (data.signInAgain) location.href = "/admin/login";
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
      if (!confirm("Replace current profile settings? Export your current settings first. Uploaded files are not included.")) return;
      replace(b.profile); setMessage("Backup loaded. Wait for All changes saved.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Restore failed"); }
  }
  return <div className="panel settings-panel">
    <h2>Language & direction</h2><label className="form-field">Public page language<select className="text-input" value={profile.language || "en"} onChange={e => replace({ ...profile, language: e.target.value as Profile["language"] })}><option value="en">English</option><option value="ckb">کوردی — Kurdish</option><option value="ar">العربية — Arabic</option></select></label><p>Arabic/Kurdish use RTL. Enter translated copy in Profile and My links. No automatic translation.</p>
    <h2>Backup & restore</h2><p>Settings and links only. Uploaded files, analytics and credentials are excluded.</p><button className="save-button" onClick={download}>Export profile</button><label className="form-field">Restore JSON<input type="file" accept=".json" onChange={e => void restore(e.target.files?.[0])} /></label>
    <h2>Account security</h2><label className="form-field">Current password<input className="text-input" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></label><label className="form-field">New password (16–256 characters)<input className="text-input" type="password" autoComplete="new-password" value={newPassword} onChange={e => setNewPassword(e.target.value)} /></label><button className="save-button" onClick={() => void action("password")}>Change password</button>
    <p role="status">{message}</p>
  </div>;
}
