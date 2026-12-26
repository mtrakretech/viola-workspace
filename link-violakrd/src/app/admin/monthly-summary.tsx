"use client";
import { useState } from "react";
import { bioPath } from "@/lib/base-path";
import type { Profile } from "@/lib/defaults";
import { Field, PanelHeading, ToggleField } from "./controls";
import { isPageClient, useClients } from "./workspace-clients";

type Message = { title: string; body: string; views: number };

/** The switch for the client's monthly message. Off until somebody turns it on. */
export function MonthlySummary({ profile, slug, onChange }: { profile: Profile; slug: string; onChange: (on: boolean, clientId?: string) => void }) {
  const { clients, error } = useClients();
  const [message, setMessage] = useState<Message | null>(null);
  const [problem, setProblem] = useState("");
  const on = profile.visibility.monthlySummary;
  const client = clients?.find(entry => isPageClient(entry, profile));
  const people = client?.accounts;

  async function look() {
    if (message) { setMessage(null); return; }
    setProblem("");
    try {
      const response = await fetch(bioPath(`/api/admin/summary?profile=${encodeURIComponent(slug)}`), { cache: "no-store" });
      if (!response.ok) throw new Error();
      setMessage(await response.json());
    } catch { setProblem("Could not load the message. Try again."); }
  }

  return <div className="panel settings-panel monthly-summary">
    <PanelHeading title="Monthly summary for the client" description="At the start of each month, the client gets a Workspace notification with last month's visits, link taps, calls and WhatsApp taps." />
    <ToggleField label="Send it every month" description={on ? "On. Each month is sent once." : "Off. Nothing is sent."} checked={on} onChange={next => onChange(next, profile.clientId ?? client?.id)} />
    {on && <Field label="Client" hint="Goes to the people who sign in to the Workspace for this client.">
      <select className="text-input" value={client?.id ?? ""} disabled={!clients} onChange={event => onChange(true, event.target.value)}>
        <option value="" disabled>{clients ? "Choose the client" : "Loading…"}</option>
        {clients?.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
      </select>
    </Field>}
    {on && clients && !error && !client && <p className="field-warning" role="status">Choose the client first. Nothing is sent until then.</p>}
    {on && client && people === 0 && <p className="field-warning" role="status">{client.name} has no Workspace account yet, so nobody would get it.</p>}
    {on && client && !!people && <p className="field-hint">{people === 1 ? "1 person gets it." : `${people} people get it.`}</p>}
    {(error || problem) && <p className="field-warning" role="status">{problem || error}</p>}
    <button type="button" className="built-in-button" aria-expanded={!!message} onClick={() => void look()}>{message ? "Hide the message" : "See last month's message"}</button>
    {message && <div className="summary-message" dir="rtl" lang="ckb"><strong>{message.title}</strong><p>{message.body.replace("{name}", client?.name ?? profile.title)}</p></div>}
    {message && !message.views && <p className="field-hint">No visits last month, so this message would not be sent.</p>}
  </div>;
}
