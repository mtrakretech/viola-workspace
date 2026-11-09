import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import './spaces.css';

export default function Index({ spaces, canEdit }: { spaces: { id: number; name: string; updated_at: string }[]; canEdit: boolean }) {
    const [name, setName] = useState('');
    return <AuthenticatedLayout title="Spaces"><div className="spaces-page"><a href="/clients-calendar/calendar">← Calendar</a><h1>Spaces</h1><p>Organize content ideas and connect them to calendar tasks.</p>{canEdit && <form className="space-create" onSubmit={e => { e.preventDefault(); router.post('/clients-calendar/spaces', { name }); }}><input required maxLength={255} value={name} onChange={e => setName(e.target.value)} placeholder="Space name" aria-label="Space name"/><button>+ New space</button></form>}<h2>Recent spaces</h2><div className="spaces-grid">{spaces.map(space => <Link href={`/clients-calendar/spaces/${space.id}`} className="spaces-client" key={space.id}><div className="spaces-client-icon">▤</div><strong>{space.name}</strong><span>Open space →</span></Link>)}</div>{!spaces.length && <p>No spaces yet.</p>}</div></AuthenticatedLayout>;
}
