import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Link, router, useForm } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import SatisfyingDeleteModal from '../../../../../../src/components/common/SatisfyingDeleteModal';
import Icon from '@/Components/Icon';
import { Pencil, LayoutGrid, List } from 'lucide-react';
import './spaces.css';

export default function Index({ spaces, canEdit }: { spaces: { id: number; name: string; updated_at: string }[]; canEdit: boolean }) {
    const create = useForm({ name: '' });
    const [deleting, setDeleting] = useState<{ id: number; name: string } | null>(null);
    const [view, setView] = useState<'cards' | 'list'>('cards');
    const [renaming, setRenaming] = useState<{ id: number; name: string } | null>(null);
    const rename = useForm({ name: '' });
    const dialog = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        if (renaming) dialog.current?.showModal();
        else dialog.current?.close();
    }, [renaming]);
    const editName = (space: { id: number; name: string }) => {
        rename.clearErrors();
        rename.setData('name', space.name);
        setRenaming(space);
    };
    return <AuthenticatedLayout title="Spaces">
        <div className="spaces-page">
            <h1>Spaces</h1>
            <p>Organize content ideas and connect them to calendar tasks.</p>
            {canEdit && <form className="space-create" onSubmit={event => {
                event.preventDefault();
                if (!create.processing) create.post('/clients-calendar/spaces', { preserveScroll: true, onSuccess: () => create.reset() });
            }}>
                <input required maxLength={255} disabled={create.processing} value={create.data.name}
                    onChange={event => create.setData('name', event.target.value)} placeholder="Space name" aria-label="Space name" />
                <button disabled={create.processing}>+ New space</button>
                {create.errors.name && <p role="alert">{create.errors.name}</p>}
            </form>}
            <div className="spaces-list-heading"><h2>Recent spaces</h2>
                <div role="group" aria-label="Space view">
                    <button type="button" aria-label="Card view" aria-pressed={view === 'cards'} onClick={() => setView('cards')}><LayoutGrid size={18}/></button>
                    <button type="button" aria-label="List view" aria-pressed={view === 'list'} onClick={() => setView('list')}><List size={18}/></button>
                </div>
            </div>
            <div className={view === 'list' ? 'spaces-grid spaces-list-view' : 'spaces-grid'}>
                {spaces.map(space => <div className="spaces-client spaces-client-card" key={space.id}>
                    <strong onDoubleClick={() => { if (canEdit) editName(space); }}>{space.name}</strong>
                    <Link href={`/clients-calendar/spaces/${space.id}`}>Open space →</Link>
                    {canEdit && <div className="space-card-actions">
                        <button type="button" aria-label={`Rename ${space.name}`} onClick={() => editName(space)}><Pencil size={17}/></button>
                        <button type="button" className="space-delete" aria-label={`Delete ${space.name}`} onClick={() => setDeleting(space)}><Icon name="trash" size={17}/></button>
                    </div>}
                </div>)}
            </div>
            {!spaces.length && <p>No spaces yet.</p>}
        </div>
        <dialog ref={dialog} className="space-rename-dialog" aria-labelledby="space-rename-title"
            onCancel={event => { if (rename.processing) event.preventDefault(); else setRenaming(null); }}
            onClose={() => setRenaming(null)}>
            <form onSubmit={event => {
                event.preventDefault();
                if (!renaming || rename.processing || !rename.data.name.trim()) return;
                rename.transform(data => ({ name: data.name.trim() }));
                rename.put(`/clients-calendar/spaces/${renaming.id}`, {
                    preserveScroll: true, onSuccess: () => setRenaming(null),
                });
            }}>
                <h2 id="space-rename-title">Rename space</h2>
                <label htmlFor="space-new-name">Space name</label>
                <input id="space-new-name" autoFocus required maxLength={255} value={rename.data.name}
                    onChange={event => rename.setData('name', event.target.value)} disabled={rename.processing}/>
                {rename.errors.name && <p role="alert">{rename.errors.name}</p>}
                <div className="space-rename-actions">
                    <button type="button" disabled={rename.processing} onClick={() => setRenaming(null)}>Cancel</button>
                    <button type="submit" disabled={rename.processing || !rename.data.name.trim()}>{rename.processing ? 'Saving…' : 'Save name'}</button>
                </div>
            </form>
        </dialog>
        <SatisfyingDeleteModal isOpen={!!deleting} title="Delete space?" itemName={deleting?.name} description="This deletes the space and its nodes. Calendar tasks will remain." onClose={() => setDeleting(null)} onConfirmDelete={() => new Promise<void>((resolve, reject) => {
        if (!deleting) { reject(new Error('Select a space to delete.')); return; }
        let settled = false;
        const timer = window.setTimeout(() => { if (!settled) { settled = true; reject(new Error('The server did not confirm deletion. Refresh to check before retrying.')); } }, 15000);
        router.delete('/clients-calendar/spaces/' + deleting.id, { preserveScroll: true, onSuccess: () => { settled = true; window.clearTimeout(timer); resolve(); }, onError: errors => { settled = true; window.clearTimeout(timer); reject(new Error(Object.values(errors)[0] || 'Unable to delete this space.')); }, onCancel: () => { settled = true; window.clearTimeout(timer); reject(new Error('Deletion was cancelled.')); }, onFinish: () => { if (!settled) { settled = true; window.clearTimeout(timer); reject(new Error('The server did not confirm deletion.')); } } });
    })} /></AuthenticatedLayout>;
}
