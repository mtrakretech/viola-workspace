"use client";
import { useEffect, useState } from "react";
import { bioPath } from "@/lib/base-path";
import type { BrandColors } from "@/lib/brand";

/** `logo` is an address the browser can show, or "" for a client without one. */
export type Client = { id: string; name: string; logo: string; colors: BrandColors | null; accounts?: number };
export const logoFile = (id: string) => bioPath(`/api/admin/client-logos?id=${encodeURIComponent(id)}`);

/** The Workspace's active clients. `clients` is null while they load. */
export function useClients() {
  const [clients, setClients] = useState<Client[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    fetch(bioPath("/api/admin/client-logos"), { cache: "no-store" })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error); if (current) setClients(data.clients); })
      .catch(reason => { if (!current) return; setClients([]); setError(reason instanceof Error && reason.message ? reason.message : "Could not load the clients."); });
    return () => { current = false; };
  }, []);
  return { clients, error };
}

export const plain = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
/** Is this the page's own client? By the saved client, else by a matching name. */
export function isPageClient(client: Client, page: { title: string; clientId?: string }) {
  if (page.clientId) return client.id === page.clientId;
  const own = plain(page.title), name = plain(client.name);
  return own.length > 2 && name.length > 2 && (name.includes(own) || own.includes(name));
}
