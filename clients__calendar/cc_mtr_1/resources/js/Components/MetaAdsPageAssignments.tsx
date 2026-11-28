import { useEffect, useState } from 'react';
export default function MetaAdsPageAssignments({ userId, clients }: { userId: number; clients: { name: string; main_logo_url?: string | null }[] }) {
    const [pages, setPages] = useState<{page_id: string; page: string; instagram: string}[]>([]);
    const [selected, setSelected] = useState<string[]>([]);
    const [busy, setBusy] = useState(true);
    const [message, setMessage] = useState('');
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        let active = true;
        fetch(`/clients-calendar/workspace/meta-ads/users/${userId}`, {headers: {Accept: 'application/json'}}).then(async response => {
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'Could not load Pages');
            if (active) { setPages(data.pages); setSelected(data.selected.map(String)); }
        }).catch(error => { if (active) { setMessage(error.message); setFailed(true); } }).finally(() => {if (active) setBusy(false);});
        return () => { active = false; };
    }, [userId]);
    async function save() {
        setBusy(true); setMessage('');
        try {
            const csrf = await fetch('/clients-calendar/workspace/csrf', {headers: {Accept: 'application/json'}}).then(response => response.json());
            const response = await fetch(`/clients-calendar/workspace/meta-ads/users/${userId}`, {method: 'POST', headers: {Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf.token}, body: JSON.stringify({page_ids: selected})});
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'Could not save Pages');
            setMessage('Meta Ads Pages saved.'); setFailed(false);
        } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save Pages'); setFailed(true); }
        finally {setBusy(false);}
    }
    return <details className="form-group user-meta-assignments">
        <summary>Meta Ads Pages <span>{selected.length} selected</span></summary>
        <div className="user-meta-options">
            {pages.filter(page => page.page_id).map(page => {
                const client = clients.find(client => client.name.toLowerCase() === page.page?.toLowerCase());
                return <label key={page.page_id}>
                    <input type="checkbox" disabled={busy} checked={selected.includes(String(page.page_id))}
                        onChange={event => setSelected(current => event.target.checked ? [...current, String(page.page_id)] : current.filter(id => id !== String(page.page_id)))} />
                    {client?.main_logo_url && <img src={client.main_logo_url} alt="" loading="lazy" />}
                    <span>{page.page || page.instagram || 'Page'}{page.instagram && <small>{page.instagram}</small>}</span>
                </label>;
            })}
        </div>
        <button className="btn" type="button" disabled={busy || !pages.length} onClick={save}>{busy ? 'Loading…' : 'Save Pages'}</button>
        {message && <p role={failed ? 'alert' : 'status'}>{message}</p>}
    </details>;
}
