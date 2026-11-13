"use client";
import { bioPath } from "@/lib/base-path";
import { useState } from "react";
export default function LoginForm() {
  const [password, setPassword] = useState(""), [error, setError] = useState("");
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError("");
    try {
      const response = await fetch(bioPath("/api/admin/login"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      if (response.ok) location.href = bioPath("/admin");
      else setError((await response.json()).error || "Sign in failed");
    } catch { setError("Could not connect. Try again."); }
  }
  return <form className="login-box" onSubmit={submit}><h1 data-ui-copy="copy-a9d845db05d7">Admin login</h1><p data-ui-copy="copy-8a30237157a9">Sign in to edit this link page.</p><label htmlFor="password" data-ui-copy="copy-71245727bf09">Password</label><input id="password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /><button type="submit" data-ui-copy="copy-0eb64fd0dcf5">Sign in</button>{error && <p className="login-error" role="alert">{error}</p>}</form>;
}
