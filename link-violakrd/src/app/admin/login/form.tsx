"use client";
import { useState } from "react";
export default function LoginForm() {
  const [password, setPassword] = useState(""), [error, setError] = useState("");
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError("");
    try {
      const response = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      if (response.ok) location.href = "/admin";
      else setError((await response.json()).error || "Sign in failed");
    } catch { setError("Could not connect. Try again."); }
  }
  return <form className="login-box" onSubmit={submit}><h1>Admin login</h1><p>Sign in to edit this link page.</p><label htmlFor="password">Password</label><input id="password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /><button type="submit">Sign in</button>{error && <p className="login-error" role="alert">{error}</p>}</form>;
}
