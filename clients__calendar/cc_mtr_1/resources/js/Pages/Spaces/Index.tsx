import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import SatisfyingDeleteModal from '../../../../../../src/components/common/SatisfyingDeleteModal';
import Icon from '@/Components/Icon';
import './spaces.css';

export default function Index({ spaces, canEdit }: { spaces: { id: number; name: string; updated_at: string }[]; canEdit: boolean }) {
    const create = useForm({ name: '' });
    const [deleting, setDeleting] = useState<{ id: number; name: string } | null>(null);
    return <AuthenticatedLayout title="Spaces"><div className="spaces-page"><h1>Spaces</h1><p>Organize content ideas and connect them to calendar tasks.</p>{canEdit && <form className="space-create" onSubmit={e => { e.preventDefault(); if (!create.processing) create.post('/clients-calendar/spaces', { preserveScroll: true, onSuccess: () => create.reset() }); }}><input required maxLength={255} disabled={create.processing} value={create.data.name} onChange={e => create.setData('name', e.target.value)} placeholder="Space name" aria-label="Space name"/><button disabled={create.processing}>+ New space</button>{create.errors.name && <p role="alert">{create.errors.name}</p>}</form>}<h2>Recent spaces</h2><div className="spaces-grid">{spaces.map(space => <div className="spaces-client spaces-client-card" key={space.id}><strong onDoubleClick={() => { if (!canEdit) return; const next = window.prompt('Space name', space.name); if (next?.trim() && next.trim() !== space.name) router.put(`/clients-calendar/spaces/${space.id}`, { name: next.trim() }, { preserveScroll: true }); }} title={canEdit ? 'Double-click to rename' : undefined}>{space.name}</strong><Link href={`/clients-calendar/spaces/${space.id}`}><span>Open space →</span></Link>{canEdit && <button type="button" className="space-delete" aria-label={`Delete ${space.name}`} onClick={() => setDeleting(space)}><Icon name="trash" size={17} /></button>}</div>)}</div>{!spaces.length && <p>No spaces yet.</p>}</div><SatisfyingDeleteModal isOpen={!!deleting} title="Delete space?" itemName={deleting?.name} description="This deletes the space and its nodes. Calendar tasks will remain." onClose={() => setDeleting(null)} onConfirmDelete={() => new Promise<void>((resolve, reject) => {
        if (!deleting) { reject(new Error('Select a space to delete.')); return; }
        let settled = false;
        const timer = window.setTimeout(() => { if (!settled) { settled = true; reject(new Error('The server did not confirm deletion. Refresh to check before retrying.')); } }, 15000);
        router.delete('/clients-calendar/spaces/' + deleting.id, { preserveScroll: true, onSuccess: () => { settled = true; window.clearTimeout(timer); resolve(); }, onError: errors => { settled = true; window.clearTimeout(timer); reject(new Error(Object.values(errors)[0] || 'Unable to delete this space.')); }, onCancel: () => { settled = true; window.clearTimeout(timer); reject(new Error('Deletion was cancelled.')); }, onFinish: () => { if (!settled) { settled = true; window.clearTimeout(timer); reject(new Error('The server did not confirm deletion.')); } } });
    })} /></AuthenticatedLayout>;
}
