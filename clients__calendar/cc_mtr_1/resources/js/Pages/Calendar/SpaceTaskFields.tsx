import { useForm, usePage } from '@inertiajs/react';
import { PageProps, Task } from '@/types';

export default function SpaceTaskFields({ task }: { task: Task }) {
    const { auth } = usePage<PageProps>().props;
    const editable = auth.isSuperAdmin || auth.user.roles?.some(role => role.slug === 'content-writer');
    const nodes = task.space_nodes?.filter(node => node.kind !== 'task') || [];
    if (!nodes.length) return null;
    return <section className="edit-task-references"><h4>Linked Space content</h4><p>Shared with the canvas. Changes apply to the original node.</p>{nodes.map(node => <NodeFields key={node.id} node={node} editable={!!editable} />)}</section>;
}

function NodeFields({ node, editable }: { node: NonNullable<Task['space_nodes']>[number]; editable: boolean }) {
    const form = useForm({ content: node.content || '' });
    const text = ['text', 'note', 'comment', 'list', 'link'].includes(node.kind);
    const base = `/clients-calendar/spaces/${node.space_id}/nodes/${node.id}`;
    return <div className="form-group">
        <a href={`/clients-calendar/spaces/${node.space_id}#node-${node.id}`}>Space #{node.space_id} · {node.kind} #{node.id}</a>
        {text && <form onSubmit={event => { event.preventDefault(); form.put(base, { preserveScroll: true }); }}>
            <label className="form-label" htmlFor={`space-content-${node.id}`}>{node.kind}</label>
            <textarea id={`space-content-${node.id}`} className="form-input" value={form.data.content} readOnly={!editable} maxLength={node.kind === 'link' ? 2048 : 10000} onChange={event => form.setData('content', event.target.value)} />
            {form.errors.content && <p role="alert">{form.errors.content}</p>}
            {editable && <button className="btn btn-secondary" disabled={form.processing || !form.isDirty}>Save linked content</button>}
            {form.recentlySuccessful && <p role="status">Saved to Space.</p>}
        </form>}
        {node.url && <a href={node.url} target="_blank" rel="noreferrer">{node.file_name || node.content || 'Open reference'}</a>}
        {node.assets?.map(asset => <div className="edit-task-reference" key={asset.id}>
            {asset.kind === 'file' && /\.(jpe?g|png|gif|webp)$/i.test(asset.name) && <img src={asset.url} alt={asset.name} />}
            <a href={asset.url} target="_blank" rel="noreferrer">{asset.name}</a>
        </div>)}
    </div>;
}
