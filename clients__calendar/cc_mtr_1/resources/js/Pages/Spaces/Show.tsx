import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Icon from '@/Components/Icon';
import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import './spaces.css';
import RichText from './RichText';
import ViolaGenerate from './ViolaGenerate';

type Asset = { id: number; kind: string; name: string; url: string };
type Node = { title: string | null; wire_color: string; assets: Asset[]; id: number; kind: 'text' | 'link' | 'file' | 'reference' | 'task' | 'note' | 'comment' | 'list'; content: string | null; file_name: string | null; task_id: number | null; x: number; y: number };
type Task = { id: number; client_id: number; user_id: number; work_type_id: number; scheduled_date: string | null; prepare_date: string | null; production_date: string | null; client?: { name: string; main_logo_path?: string | null }; user?: { name: string; avatar_url?: string | null }; work_type?: { name: string } };
type Item = { id: number; name: string };

function wirePath(a: { x: number; y: number }, b: { x: number; y: number }) {
    const right = b.x >= a.x;
    const x1 = a.x + (right ? 292 : -32), x2 = b.x + (right ? -32 : 292);
    const bend = Math.max(60, Math.abs(x2 - x1) * .45);
    const direction = right ? 1 : -1;
    return `M ${x1} ${a.y + 65} C ${x1 + direction * bend} ${a.y + 65}, ${x2 - direction * bend} ${b.y + 65}, ${x2} ${b.y + 65}`;
}

export default function Show({ client, clients, nodes, connections, library, tasks, employees, workTypes, canEdit, canCreateTask }: { client: Item; clients: Item[]; nodes: Node[]; connections: {id: number; source_id: number; target_id: number}[]; library: {id: number; title: string; kind: string}[]; tasks: Task[]; employees: Item[]; workTypes: Item[]; canEdit: boolean; canCreateTask: boolean }) {
    const base = `/clients-calendar/spaces/${client.id}`;
    const [positions, setPositions] = useState<Record<number, { x: number; y: number }>>({});
    const [showTask, setShowTask] = useState(false);
    const [editingTask, setEditingTask] = useState<number | null>(null);
    const [taskDraft, setTaskDraft] = useState({ client_id: '', user_id: '', work_type_id: '', date: '' });
    const [task, setTask] = useState({ client_id: '', user_id: '', work_type_id: '', date: new Date().toLocaleDateString('en-CA'), phase: 'post' });
    const [view, setView] = useState({ x: 0, y: 0, zoom: 1 });
    const [hand, setHand] = useState(false);
    const [panning, setPanning] = useState(false);
    const [menu, setMenu] = useState<{ id: number; x: number; y: number } | null>(null);
    const [cut, setCut] = useState(false);
    const [settings, setSettings] = useState(false);
    const [showLibrary, setShowLibrary] = useState(false);
    const [showAI, setShowAI] = useState(false);
    const [history, setHistory] = useState<{ id: number; task?: boolean; taskConnection?: { before: number | null; after: number | null }; connection?: { source: number; target: number; created: boolean }; before: { x: number; y: number } | string; after: { x: number; y: number } | string }[]>([]);
    const [historyIndex, setHistoryIndex] = useState(0);
    const [grid, setGrid] = useState(() => localStorage.getItem('space-grid') !== 'off');
    const [connectedTarget, setConnectedTarget] = useState<string | null>(null);
    const [wire, setWire] = useState<{ id: number; x: number; y: number; side: 'left' | 'right' } | null>(null);
    const hiddenTasks: number[] = [];
    const [taskPositions, setTaskPositions] = useState<Record<number, { x: number; y: number }>>(() => {
        try { return JSON.parse(localStorage.getItem(`space-task-positions-${client.id}`) || '{}'); } catch { return {}; }
    });
    const viewport = useRef<HTMLDivElement>(null);
    const fitSpaceView = () => {
        const el = viewport.current;
        if (!el) return;
        const points = [...nodes, ...tasks.filter(t => nodes.some(n => n.kind === 'task' && n.task_id === t.id)).map(t => taskPositions[t.id] || { x: 740, y: 65 + tasks.findIndex(task => task.id === t.id) * 170 })];
        if (!points.length) {
            setView({ zoom: 1, x: el.clientWidth / 2 - 360, y: el.clientHeight / 2 - 280 });
            return;
        }
        const left = Math.min(...points.map(point => point.x));
        const top = Math.min(...points.map(point => point.y));
        const right = Math.max(...points.map(point => point.x + 320));
        const bottom = Math.max(...points.map(point => point.y + 400));
        const width = Math.max(1, right - left);
        const height = Math.max(1, bottom - top);
        const zoom = Math.max(.1, Math.min(1, (el.clientWidth - 104) / width, (el.clientHeight - 120) / height));
        setView({ zoom, x: (el.clientWidth - width * zoom) / 2 - left * zoom, y: (el.clientHeight - height * zoom) / 2 - top * zoom });
    };
    useEffect(() => {
        const frame = requestAnimationFrame(() => {
            const match = /^#node-(\d+)$/.exec(window.location.hash);
            const node = match && nodes.find(n => n.id === Number(match[1]));
            const el = viewport.current;
            if (!el) return;
            if (node) setView({ zoom: 1, x: el.clientWidth / 2 - node.x - 130, y: el.clientHeight / 2 - node.y - 80 });
            else fitSpaceView();
        });
        return () => cancelAnimationFrame(frame);
    }, [client.id]);
    const save = (node: Node, values: Record<string, string | number | null>) => router.put(`${base}/nodes/${node.id}`, values, { preserveScroll: true });
    const connectTask = (node: Node, taskId: number | null) => {
        if (node.task_id === taskId) return;
        router.put(`${base}/nodes/${node.id}/history-task`, { expected: node.task_id, task_id: taskId }, { preserveScroll: true, onSuccess: () => { setHistory(h => [...h.slice(0, historyIndex), { id: node.id, taskConnection: { before: node.task_id, after: taskId }, before: '', after: '' }]); setHistoryIndex(historyIndex + 1); } });
    };
    const add = (kind: 'text' | 'link' | 'file' | 'reference' | 'note' | 'comment' | 'list', file?: File) => {
        const data: Record<string, string | number | File> = { kind, x: Math.round(((viewport.current?.clientWidth || 800) / 2 - view.x) / view.zoom - 130), y: Math.round(((viewport.current?.clientHeight || 600) / 2 - view.y) / view.zoom - 80) };
        if (file) data.file = file;
        router.post(`${base}/nodes`, data, { preserveScroll: true });
    };
    const connect = (event: React.PointerEvent, node: Node, side: 'left' | 'right' = 'right') => {
        if (!canEdit || hand) return;
        event.preventDefault(); event.stopPropagation();
        const rect = viewport.current!.getBoundingClientRect();
        const point = (e: PointerEvent) => ({ x: (e.clientX - rect.left - view.x) / view.zoom, y: (e.clientY - rect.top - view.y) / view.zoom });
        const move = (e: PointerEvent) => setWire({ id: node.id, side, ...point(e) });
        const up = (e: PointerEvent) => {
            window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); setWire(null);
            const target = Array.from(viewport.current?.querySelectorAll<HTMLElement>('[data-space-target]') || []).reverse().find(element => {
                const rect = element.getBoundingClientRect();
                const tolerance = 52 * view.zoom;
                return e.clientX >= rect.left - tolerance && e.clientX <= rect.right + tolerance && e.clientY >= rect.top - tolerance && e.clientY <= rect.bottom + tolerance && element.dataset.spaceTarget !== `node:${node.id}`;
            });
            if (!target) return;
            const [kind, rawId] = (target.dataset.spaceTarget || '').split(':');
            const id = Number(rawId);
            if (kind === 'task' && node.task_id !== id) { connectTask(node, id); setConnectedTarget(`task:${id}`); window.setTimeout(() => setConnectedTarget(null), 1200); }
            if (kind === 'node' && id !== node.id) { const source = side === 'left' ? id : node.id, target = side === 'left' ? node.id : id; if (connections.some(c => c.source_id === source && c.target_id === target)) return; setConnectedTarget(`node:${id}`); window.setTimeout(() => setConnectedTarget(null), 1200); router.post(`${base}/connections`, { source_id: source, target_id: target }, { preserveScroll: true, onSuccess: () => { setHistory(h => [...h.slice(0, historyIndex), { id: source, connection: { source, target, created: true }, before: '', after: '' }]); setHistoryIndex(historyIndex + 1); } }); }
        };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    };
    const drag = (event: React.PointerEvent, node: Node) => {
        if (!canEdit || hand || event.button !== 0) return;
        event.preventDefault(); event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        const start = positions[node.id] || node;
        const sx = event.clientX, sy = event.clientY;
        let next = { x: start.x, y: start.y };
        const move = (e: PointerEvent) => { next = { x: Math.round(start.x + (e.clientX - sx) / view.zoom), y: Math.round(start.y + (e.clientY - sy) / view.zoom) }; setPositions(p => ({ ...p, [node.id]: next })); };
        const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); if (next.x !== start.x || next.y !== start.y) { setHistory(h => [...h.slice(0, historyIndex), { id: node.id, before: { x: start.x, y: start.y }, after: next }]); setHistoryIndex(historyIndex + 1); save(node, next); } };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    };
    const replayMove = (redo: boolean) => {
        const index = redo ? historyIndex : historyIndex - 1;
        const action = history[index];
        if (!action) return;
        if (action.taskConnection) { const c = action.taskConnection; router.put(`${base}/nodes/${action.id}/history-task`, { expected: redo ? c.before : c.after, task_id: redo ? c.after : c.before }, { preserveScroll: true, onSuccess: () => setHistoryIndex(redo ? index + 1 : index) }); return; }
        if (action.connection) { const c = action.connection; router.put(`${base}/connections/history`, { source_id: c.source, target_id: c.target, present: redo ? c.created : !c.created }, { preserveScroll: true, onSuccess: () => setHistoryIndex(redo ? index + 1 : index) }); return; }
        const point = redo ? action.after : action.before;
        if (typeof point === 'string') { const expected = redo ? action.before : action.after; router.put(`${base}/nodes/${action.id}/history-content`, { expected: expected as string, content: point }, { preserveScroll: true, onSuccess: () => setHistoryIndex(redo ? index + 1 : index) }); return; }
        if (action.task) {
            setTaskPositions(p => { const result = { ...p, [action.id]: point }; try { localStorage.setItem(`space-task-positions-${client.id}`, JSON.stringify(result)); } catch {} return result; });
        } else {
            const node = nodes.find(n => n.id === action.id);
            if (!node) return;
            const expected = (redo ? action.before : action.after) as { x: number; y: number };
            router.put(`${base}/nodes/${node.id}/history-position`, { expected_x: expected.x, expected_y: expected.y, ...point }, { preserveScroll: true, onSuccess: () => { setPositions(p => ({ ...p, [node.id]: point })); setHistoryIndex(redo ? index + 1 : index); } });
            return;
        }
        setHistoryIndex(redo ? index + 1 : index);
    };
    const pan = (event: React.PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0 || (!hand && (event.target as HTMLElement).closest('.space-node, .space-task-node'))) return;
        event.preventDefault();
        const start = view, sx = event.clientX, sy = event.clientY;
        setPanning(true);
        const move = (e: PointerEvent) => setView(v => ({ ...v, x: start.x + e.clientX - sx, y: start.y + e.clientY - sy }));
        const up = () => { setPanning(false); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    };
    const dragTask = (event: React.PointerEvent, id: number, index: number) => {
        if (!canEdit || hand || event.button !== 0) return;
        event.preventDefault(); event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        const start = taskPositions[id] || { x: 740, y: 65 + index * 170 }, sx = event.clientX, sy = event.clientY;
        let next = start;
        const move = (e: PointerEvent) => { next = { x: Math.round(start.x + (e.clientX - sx) / view.zoom), y: Math.round(start.y + (e.clientY - sy) / view.zoom) }; setTaskPositions(p => ({ ...p, [id]: next })); };
        const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); if (next.x !== start.x || next.y !== start.y) { setHistory(h => [...h.slice(0, historyIndex), { id, task: true, before: start, after: next }]); setHistoryIndex(historyIndex + 1); } setTaskPositions(p => { const result = { ...p, [id]: next }; try { localStorage.setItem(`space-task-positions-${client.id}`, JSON.stringify(result)); } catch {} return result; }); };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    };
    useEffect(() => {
        const el = viewport.current;
        if (!el) return;
        const wheel = (event: WheelEvent) => {
            event.preventDefault();
            if (event.ctrlKey || event.metaKey) {
                const rect = el.getBoundingClientRect();
                const cx = event.clientX - rect.left, cy = event.clientY - rect.top;
                setView(v => { const scale = Math.max(.3, Math.min(2, v.zoom * Math.exp(-event.deltaY * .01))); return { zoom: scale, x: cx - (cx - v.x) * scale / v.zoom, y: cy - (cy - v.y) * scale / v.zoom }; });
            } else setView(v => ({ ...v, x: v.x - event.deltaX, y: v.y - event.deltaY }));
        };
        el.addEventListener('wheel', wheel, { passive: false });
        return () => el.removeEventListener('wheel', wheel);
    }, []);
    useEffect(() => {
        const key = (event: KeyboardEvent) => {
            if ((event.target as HTMLElement)?.closest('input,textarea,select,[contenteditable=true]')) return;
            if (event.key === 'h' || event.key === 'H') setHand(true);
            if (event.key === 'v' || event.key === 'V') setHand(false);
            if ((event.ctrlKey || event.metaKey) && event.key === '0') { event.preventDefault(); setView({ x: 0, y: 0, zoom: 1 }); }
        };
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    }, []);
    const zoom = (amount: number) => setView(v => {
        const scale = Math.max(.3, Math.min(2, v.zoom * amount));
        const cx = (viewport.current?.clientWidth || 0) / 2, cy = (viewport.current?.clientHeight || 0) / 2;
        return { zoom: scale, x: cx - (cx - v.x) * scale / v.zoom, y: cy - (cy - v.y) * scale / v.zoom };
    });
    return <AuthenticatedLayout title={`${client.name} Space`}><div className="space-shell">
        <div className="space-header"><div><a href="/clients-calendar/spaces">← Spaces</a><h1>{client.name}</h1><p>Content ideas connected to calendar tasks</p></div></div>
        {canEdit && <div className="space-tools">{canCreateTask && <button onClick={() => setShowTask(!showTask)} aria-label="Create task" title="Create task"><Icon name="calendar" /></button>}<button onClick={() => add('text')} aria-label="Add text" title="Add text"><Icon name="text" /></button><button onClick={() => add('reference')} aria-label="Add reference" title="Add reference"><Icon name="image" /></button><button onClick={() => add('list')} aria-label="Add list" title="Add list"><Icon name="list" /></button><button onClick={() => add('note')} aria-label="Add note" title="Add note"><Icon name="note" /></button><button onClick={() => add('comment')} aria-label="Add comment" title="Add comment"><Icon name="comment" /></button><button onClick={() => setShowAI(!showAI)} aria-label="Viola AI" title="Viola AI"><Icon name="send" /></button><button onClick={() => setShowLibrary(!showLibrary)} aria-label="Library" title="Library"><Icon name="layers" /></button></div>}
        <div ref={viewport} className={`space-viewport${grid ? '' : ' space-no-grid'}${panning ? ' is-panning' : ''}${hand ? ' is-hand' : ''}`} onPointerDown={pan}><div className="space-canvas" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>
        {showTask && <form className="space-task-form space-task-draft" onPointerDown={e => e.stopPropagation()} onSubmit={e => { e.preventDefault(); router.post(`${base}/tasks`, task, { preserveScroll: true, onSuccess: () => setShowTask(false) }); }}><select required aria-label="Client" value={task.client_id} onChange={e => setTask({ ...task, client_id: e.target.value })}><option value="">Client</option>{clients.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select><select required aria-label="Employee" value={task.user_id} onChange={e => setTask({ ...task, user_id: e.target.value })}><option value="">Employee</option>{employees.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select><select required aria-label="Work type" value={task.work_type_id} onChange={e => setTask({ ...task, work_type_id: e.target.value })}><option value="">Work type</option>{workTypes.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select><input required aria-label="Date" type="date" value={task.date} onChange={e => setTask({ ...task, date: e.target.value })}/><button>Create</button><button type="button" onClick={() => setShowTask(false)}>Cancel</button></form>}
            {!nodes.length && <div className="space-empty"><h2>Your space is ready</h2><p>{canEdit ? 'Add text, files or links, then connect them to a task.' : 'No ideas have been added yet.'}</p></div>}
            <svg className={`space-lines${cut ? ' is-cut' : ''}`} aria-hidden={!cut}>{nodes.filter(n => n.kind !== 'task' && n.task_id && !hiddenTasks.includes(n.task_id) && tasks.some(t => t.id === n.task_id)).map(n => { const p = positions[n.id] || n; const i = tasks.findIndex(t => t.id === n.task_id); const target = taskPositions[n.task_id!] || { x: 740, y: 65 + i * 170 }; return <path key={n.id} d={wirePath(p, target)} style={{ stroke: n.wire_color }} />; })}{connections.map(c => { const a = nodes.find(n => n.id === c.source_id), b = nodes.find(n => n.id === c.target_id); if (!a || !b) return null; const p = positions[a.id] || a, q = positions[b.id] || b; return <path key={`c${c.id}`} d={wirePath(p, q)} style={{ stroke: a.wire_color }} onClick={() => { if (cut && canEdit) router.delete(`${base}/connections/${c.id}`, { preserveScroll: true, onSuccess: () => { setHistory(h => [...h.slice(0, historyIndex), { id: c.source_id, connection: { source: c.source_id, target: c.target_id, created: false }, before: '', after: '' }]); setHistoryIndex(historyIndex + 1); } }); }} />; })}{wire && (() => { const n = nodes.find(n => n.id === wire.id); if (!n) return null; const p = positions[n.id] || n; return <path className="space-wire-preview" d={`M ${p.x + (wire.side === 'left' ? -32 : 292)} ${p.y + 65} C ${p.x + (wire.side === 'left' ? -122 : 382)} ${p.y + 65}, ${wire.x - 90} ${wire.y}, ${wire.x} ${wire.y}`} />; })()}</svg>
            {tasks.map((t, i) => { const taskNode = nodes.find(n => n.kind === 'task' && n.task_id === t.id); if (!taskNode) return null; const p = taskPositions[t.id] || { x: 740, y: 65 + i * 170 }; return <div data-space-target={`task:${t.id}`} className={`space-task-node${connectedTarget === `task:${t.id}` ? ' is-connected' : ''}`} key={t.id} style={{ left: p.x, top: p.y }} onPointerDown={e => { if (!(e.target as HTMLElement).closest('button, form')) dragTask(e, t.id, i); }}>{canEdit && <button className="space-remove-task" aria-label="Remove task box from canvas" onPointerDown={e => e.stopPropagation()} onClick={() => { if (window.confirm('Remove this box? The calendar task will remain.')) router.delete(`${base}/nodes/${taskNode.id}`, { preserveScroll: true }); }}>×</button>}<span className="space-anchor space-anchor-in" aria-hidden="true"><Icon name="calendar" size={15}/></span><span className="space-anchor space-anchor-out" aria-hidden="true"><Icon name="calendar" size={15}/></span>{canEdit && editingTask !== t.id && <button type="button" onClick={() => { setTaskDraft({ client_id: String(t.client_id), user_id: String(t.user_id), work_type_id: String(t.work_type_id), date: (t.scheduled_date || t.prepare_date || t.production_date || '').slice(0, 10) }); setEditingTask(t.id); }}>Edit task</button>}{editingTask === t.id && <form className="space-task-edit" onPointerDown={e => e.stopPropagation()} onSubmit={e => { e.preventDefault(); router.put(`${base}/tasks/${taskNode.id}`, taskDraft, { preserveScroll: true, onSuccess: () => setEditingTask(null) }); }}><label>Client<select required value={taskDraft.client_id} onChange={e => setTaskDraft({ ...taskDraft, client_id: e.target.value })}>{clients.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label><label>Employee<select required value={taskDraft.user_id} onChange={e => setTaskDraft({ ...taskDraft, user_id: e.target.value })}>{employees.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label><label>Work type<select required value={taskDraft.work_type_id} onChange={e => setTaskDraft({ ...taskDraft, work_type_id: e.target.value })}>{workTypes.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label><label>Date<input required type="date" value={taskDraft.date} onChange={e => setTaskDraft({ ...taskDraft, date: e.target.value })}/></label><button>Save</button><button type="button" onClick={() => setEditingTask(null)}>Cancel</button></form>}<strong className="space-task-person space-task-client">{t.client?.main_logo_path && <img src={`/clients-calendar/storage/${t.client.main_logo_path}`} alt="" />}{t.client?.name || 'Client'}</strong><p className="space-task-person">{t.user?.avatar_url && <img src={t.user.avatar_url} alt="" />}{t.work_type?.name || 'Task'} · {t.user?.name || 'Unassigned'}</p><p>{(t.scheduled_date || t.prepare_date || t.production_date || '').slice(0, 10)}</p></div>; })}
            {nodes.filter(node => node.kind !== 'task').map(node => { const p = positions[node.id] || node; return <div data-space-target={`node:${node.id}`} key={node.id} onContextMenu={e => { if (canEdit) { e.preventDefault(); setMenu({ id: node.id, x: e.clientX, y: e.clientY }); } }} className={`space-node${connectedTarget === `node:${node.id}` ? ' is-connected' : ''}`} style={{ left: p.x, top: p.y }}>{canEdit ? <button className="space-anchor space-anchor-in space-anchor-connect" aria-label="Drag left anchor to connect node" onPointerDown={e => connect(e, node, 'left')}><Icon name={node.kind === 'list' ? 'list' : node.kind === 'text' ? 'text' : node.kind === 'note' ? 'note' : node.kind === 'comment' ? 'comment' : 'image'} size={15} /></button> : <span className="space-anchor space-anchor-in" aria-hidden="true"><Icon name={node.kind === 'list' ? 'list' : node.kind === 'text' ? 'text' : node.kind === 'note' ? 'note' : node.kind === 'comment' ? 'comment' : 'image'} size={15} /></span>}{canEdit && <button className="space-anchor space-anchor-out" aria-label="Drag to connect node" onPointerDown={e => connect(e, node)}><Icon name={node.kind === 'list' ? 'list' : node.kind === 'text' ? 'text' : node.kind === 'note' ? 'note' : node.kind === 'comment' ? 'comment' : 'image'} size={15} /></button>}<div className="space-node-heading" onPointerDown={e => { if (!(e.target as HTMLElement).closest('button')) drag(e, node); }}><strong className="space-node-title"><Icon name={node.kind === 'list' ? 'list' : node.kind === 'text' ? 'text' : node.kind === 'note' ? 'note' : node.kind === 'comment' ? 'comment' : 'image'} size={16} />{node.title || (node.kind === 'list' ? 'List' : node.kind === 'text' ? 'Text' : node.kind === 'note' ? 'Note' : node.kind === 'comment' ? 'Comment' : 'Reference')}</strong>{canEdit && <button aria-label="Delete node" onPointerDown={e => e.stopPropagation()} onClick={() => { if (window.confirm('Delete this node?')) router.delete(`${base}/nodes/${node.id}`, { preserveScroll: true }); }}>×</button>}</div><div className="space-node-body">{['text', 'note', 'comment', 'list'].includes(node.kind) ? <RichText value={node.content || ''} editable={canEdit} onSave={content => { setHistory(h => [...h.slice(0, historyIndex), { id: node.id, before: node.content || '', after: content }]); setHistoryIndex(historyIndex + 1); save(node, { content }); }}/> : <>{node.file_name && <a href={`/clients-calendar/spaces/files/${node.id}`}>↓ {node.file_name}</a>}{node.kind === 'link' && <a href={node.content || '#'} target="_blank" rel="noopener noreferrer">↗ {node.content}</a>}{node.kind === 'reference' && <><div className="space-asset-gallery">{node.assets?.map(asset => <div key={asset.id} className="space-asset">{asset.kind === 'file' && /\.(png|jpe?g|gif|webp)$/i.test(asset.name) && <img src={asset.url} alt={asset.name} />}{asset.kind === 'file' && /\.(mp4|webm)$/i.test(asset.name) && <video controls src={asset.url} />}{asset.kind === 'file' && /\.(png|jpe?g|gif|webp)$/i.test(asset.name) ? null : <a href={asset.url} target="_blank" rel="noopener noreferrer">↗ {asset.name}</a>}</div>)}</div>{canEdit && <label>Files or links · either is optional<input type="file" multiple onChange={e => { const files = Array.from(e.target.files || []); if (files.length) router.post(`${base}/nodes/${node.id}/assets`, { files }, { preserveScroll: true }); e.target.value = ''; }}/><small>Up to 20 files, 50 MB each.</small></label>}{canEdit && <form onSubmit={e => { e.preventDefault(); const form = e.currentTarget; const input = form.elements.namedItem('link') as HTMLInputElement; router.post(`${base}/nodes/${node.id}/assets`, { link: input.value }, { preserveScroll: true, onSuccess: () => form.reset(), onError: errors => window.alert(Object.values(errors).join(' ')) }); }}><input name="link" type="url" required aria-label="Reference link" placeholder="https://... (no file required)"/><button>+ Add link</button></form>}{node.content && <a href={node.content} target="_blank" rel="noopener noreferrer">↗ {node.content}</a>}</>}</>}{canEdit && <label className="space-wire-color">Line color <input type="color" aria-label="Line color" value={node.wire_color || '#c2c2c2'} onChange={e => save(node, { wire_color: e.target.value })}/></label>}{canEdit && connections.filter(c => c.source_id === node.id).map(c => <button key={c.id} onClick={() => router.delete(`${base}/connections/${c.id}`, { preserveScroll: true })}>Disconnect node #{c.target_id} ×</button>)}</div></div>; })}
        </div></div>{menu && (() => { const node = nodes.find(n => n.id === menu.id); if (!node) return null; return <div className="space-context-backdrop" onClick={() => setMenu(null)}><div className="space-context" style={{ left: menu.x, top: menu.y }} onClick={e => e.stopPropagation()}><button onClick={() => { const title = window.prompt('Node name', node.title || ''); if (title !== null) save(node, { title: title.trim() || null }); setMenu(null); }}>Rename</button>{['text', 'note', 'comment', 'list'].includes(node.kind) && <button onClick={() => { router.post(`${base}/nodes/${node.id}/duplicate`, {}, { preserveScroll: true }); setMenu(null); }}>Duplicate</button>}{['text', 'note', 'comment', 'list'].includes(node.kind) && <button onClick={() => { const title = window.prompt('Library item name', node.title || ''); if (title?.trim()) router.post(`${base}/nodes/${node.id}/library`, { title: title.trim() }, { preserveScroll: true }); setMenu(null); }}>Save to library</button>}<button onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/clients-calendar/spaces/${client.id}#node-${node.id}`); setMenu(null); }}>Copy node link</button>{node.task_id && <button onClick={() => { connectTask(node, null); setMenu(null); }}>Disconnect task</button>}<button onClick={() => { if (window.confirm('Delete this node?')) router.delete(`${base}/nodes/${node.id}`, { preserveScroll: true }); setMenu(null); }}>Delete</button></div></div>; })()}<div className="space-canvas-controls">{canEdit && <><button type="button" aria-label="Undo node move" title="Undo node move" disabled={historyIndex === 0} onClick={() => replayMove(false)}><Icon name="undo" /></button><button type="button" aria-label="Redo node move" title="Redo node move" disabled={historyIndex >= history.length} onClick={() => replayMove(true)}><Icon name="redo" /></button></>}<button type="button" aria-label="Canvas settings" title="Canvas settings" onClick={() => setSettings(!settings)}><Icon name="menu" /></button><button type="button" aria-label="Select nodes" aria-pressed={!hand} onClick={() => setHand(false)} title="Select nodes"><Icon name="pointer" /></button><button type="button" aria-label="Cut connections" aria-pressed={cut} title="Cut connections" onClick={() => setCut(!cut)}><Icon name="scissors" /></button><button type="button" aria-label="Pan canvas" aria-pressed={hand} onClick={() => setHand(true)} title="Pan canvas"><Icon name="hand" /></button></div><div className="space-zoom"><button type="button" aria-label="Zoom out" onClick={() => zoom(1 / 1.2)}>−</button><button type="button" aria-label="Fit all space items" onClick={fitSpaceView}>{Math.round(view.zoom * 100)}%</button><button type="button" aria-label="Zoom in" onClick={() => zoom(1.2)}>+</button></div>
    {showAI && <div className="space-ai-panel"><button aria-label="Close Viola AI" onClick={() => setShowAI(false)}>×</button><ViolaGenerate onInsert={content => { const x = Math.round(((viewport.current?.clientWidth || 800) / 2 - view.x) / view.zoom - 130); const y = Math.round(((viewport.current?.clientHeight || 600) / 2 - view.y) / view.zoom - 80); router.post(`${base}/nodes`, { kind: 'text', content, x, y }, { preserveScroll: true, onSuccess: () => setShowAI(false) }); }}/></div>}{showLibrary && <div className="space-library"><strong>Library</strong>{library.length ? library.map(item => <button key={item.id} onClick={() => { const x = Math.round(((viewport.current?.clientWidth || 800) / 2 - view.x) / view.zoom - 130); const y = Math.round(((viewport.current?.clientHeight || 600) / 2 - view.y) / view.zoom - 80); router.post(`${base}/library/${item.id}`, { x, y }, { preserveScroll: true }); setShowLibrary(false); }}>{item.title}</button>) : <p>No saved items.</p>}<button onClick={() => setShowLibrary(false)}>Close</button></div>}{settings && <div className="space-settings"><label><input type="checkbox" checked={grid} onChange={e => { setGrid(e.target.checked); localStorage.setItem('space-grid', e.target.checked ? 'on' : 'off'); }}/> Show canvas grid</label><button onClick={() => setSettings(false)}>Close</button></div>}</div></AuthenticatedLayout>;
}
