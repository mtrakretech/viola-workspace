import WorkTypePicker from "@/Components/WorkTypePicker";
import { confirmDelete } from '../../lib/confirmDelete';
import { Dialog } from '@headlessui/react';
import CalendarPersonPicker from '@/Components/CalendarPersonPicker';
import axios from 'axios';
import { borderPaths } from './borderPaths';
import { pinchView } from './touchView';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Icon from '@/Components/Icon';
import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { liveHold } from '@/liveUpdates';
import './spaces.css';
import RichText from './RichText';
import ViolaGenerate from './ViolaGenerate';

type Asset = { id: number; kind: string; name: string; url: string };
type Node = { title: string | null; wire_color: string; assets: Asset[]; id: number; kind: 'text' | 'link' | 'file' | 'reference' | 'task' | 'note' | 'comment' | 'list'; content: string | null; file_name: string | null; task_id: number | null; x: number; y: number };
type Task = { id: number; client_id: number; user_id: number; work_type_id: number; scheduled_date: string | null; prepare_date: string | null; production_date: string | null; client?: { name: string; main_logo_path?: string | null }; user?: { name: string; avatar_url?: string | null }; work_type?: { name: string } };
type Item = { id: number; name: string; main_logo_url?: string | null; avatar_url?: string | null };

function wirePath(a: { x: number; y: number }, b: { x: number; y: number }) {
    const right = b.x >= a.x;
    const x1 = a.x + (right ? 292 : -32), x2 = b.x + (right ? -32 : 292);
    const bend = Math.max(60, Math.abs(x2 - x1) * .45);
    const direction = right ? 1 : -1;
    return `M ${x1} ${a.y + 65} C ${x1 + direction * bend} ${a.y + 65}, ${x2 - direction * bend} ${b.y + 65}, ${x2} ${b.y + 65}`;
}

function BorderPulse({ right }: { right: boolean }) {
    const svg = useRef<SVGSVGElement>(null);
    const [size, setSize] = useState({ width: 0, height: 0 });
    useEffect(() => {
        const parent = svg.current?.parentElement;
        if (!parent) return;
        const update = () => setSize({ width: parent.clientWidth, height: parent.clientHeight });
        update();
        const observer = new ResizeObserver(update); observer.observe(parent);
        return () => observer.disconnect();
    }, []);
    return <svg ref={svg} className="space-border-pulse" aria-hidden="true" viewBox={'0 0 ' + size.width + ' ' + size.height}>
        <g transform={right ? 'translate(' + size.width + ' 0) scale(-1 1)' : undefined}>{size.width > 0 && borderPaths(size.width, size.height).map((d, index) => <path key={index} d={d} pathLength={1} />)}</g>
    </svg>;
}

export default function Show({ client, clients, nodes: serverNodes, connections: serverConnections, library, tasks, employees, workTypes, canEdit, canCreateTask }: { client: Item; clients: Item[]; nodes: Node[]; connections: {id: number; source_id: number; target_id: number}[]; library: {id: number; title: string; kind: string}[]; tasks: Task[]; employees: Item[]; workTypes: Item[]; canEdit: boolean; canCreateTask: boolean }) {
    const base = `/clients-calendar/spaces/${client.id}`;
    const [nodes, setNodes] = useState(serverNodes);
    const [connections, setConnections] = useState(serverConnections);
    useEffect(() => setNodes(serverNodes), [serverNodes]);
    useEffect(() => setConnections(serverConnections), [serverConnections]);
    const saves = useRef(new Map<number, Promise<void>>());
    const [positions, setPositions] = useState<Record<number, { x: number; y: number }>>({});
    // A saved position no longer needs its local copy, which would hide a later move by someone else.
    useEffect(() => setPositions(current => Object.fromEntries(Object.entries(current).filter(([id, point]) => { const node = serverNodes.find(item => item.id === Number(id)); return node && (node.x !== point.x || node.y !== point.y); }))), [serverNodes]);
    const [draftPosition, setDraftPosition] = useState({ x: 740, y: 100 });
    const [showTask, setShowTask] = useState(false);
    const [editingTask, setEditingTask] = useState<number | null>(null);
    const [taskDraft, setTaskDraft] = useState({ client_id: '', user_id: '', work_type_id: '', date: '' });
    const [task, setTask] = useState({ client_id: '', user_id: '', work_type_id: '', date: new Date().toLocaleDateString('en-CA'), phase: 'post' });
    const [view, setView] = useState(() => {
        try { const value = JSON.parse(sessionStorage.getItem('space-view-' + client.id) || 'null'); if (value && [value.x, value.y, value.zoom].every(Number.isFinite) && value.zoom >= .01 && value.zoom <= 2) return value as { x: number; y: number; zoom: number }; } catch {}
        return { x: 0, y: 0, zoom: 1 };
    });
    const [help, setHelp] = useState(false);
    const [exitOpen, setExitOpen] = useState(false);
    const gesturing = useRef(false);
    const longPress = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const viewRef = useRef(view); viewRef.current = view;
    const restoredView = useRef(false);
    const [hand, setHand] = useState(false);
    const [panning, setPanning] = useState(false);
    const [linkMenu, setLinkMenu] = useState<{ x: number; y: number; connection?: number; node?: number } | null>(null);
    const [menu, setMenu] = useState<{ id: number; x: number; y: number } | null>(null);
    const [cut, setCut] = useState(false);
    const [settings, setSettings] = useState(false);
    const [showLibrary, setShowLibrary] = useState(false);
    const [showAI, setShowAI] = useState(false);
    const [history, setHistory] = useState<{ id: number; task?: boolean; taskConnection?: { before: number | null; after: number | null }; connection?: { source: number; target: number; created: boolean }; before: { x: number; y: number } | string; after: { x: number; y: number } | string }[]>([]);
    const [historyIndex, setHistoryIndex] = useState(0);
    const [grid, setGrid] = useState(() => localStorage.getItem('space-grid') !== 'off');
    const [pulse, setPulse] = useState<{ source: number; target: number; kind: string; color: string; reverse: boolean } | null>(null);
    useEffect(() => {
        if (!pulse) return;
        const arrival = window.setTimeout(() => setConnectedTarget(pulse.reverse ? 'node:' + pulse.source : pulse.kind + ':' + pulse.target), 650);
        const finish = window.setTimeout(() => { setPulse(null); setConnectedTarget(null); }, 1650);
        return () => { clearTimeout(arrival); clearTimeout(finish); };
    }, [pulse]);
    const [connectedTarget, setConnectedTarget] = useState<string | null>(null);
    const [pendingWire, setPendingWire] = useState<{ id: number; side: 'left' | 'right'; task?: boolean } | null>(null);
    const [wire, setWire] = useState<{ id: number; x: number; y: number; side: 'left' | 'right' } | null>(null);
    const hiddenTasks: number[] = [];
    const [taskPositions, setTaskPositions] = useState<Record<number, { x: number; y: number }>>(() => {
        try { return JSON.parse(localStorage.getItem(`space-task-positions-${client.id}`) || '{}'); } catch { return {}; }
    });
    const [arranging, setArranging] = useState(false);
    const arrangeFrame = useRef(0);
    const motionActive = useRef(false);
    const fitAfterArrange = useRef(false);
    const [arrangePreview, setArrangePreview] = useState<Record<string, { x: number; y: number }> | null>(null);
    useEffect(() => { liveHold.current = () => saves.current.size > 0 || arranging || showTask || editingTask !== null || Boolean(wire || pendingWire); });
    useEffect(() => () => { liveHold.current = null; }, []);
    useEffect(() => () => cancelAnimationFrame(arrangeFrame.current), []);
    const viewport = useRef<HTMLDivElement>(null);
    const fitSpaceView = () => {
        const el = viewport.current;
        if (!el) return;
        const points = Array.from(el.querySelectorAll<HTMLElement>('[data-space-target]')).map(element => {
            const rect = element.getBoundingClientRect(), parent = el.getBoundingClientRect();
            return { x: (rect.left - parent.left - view.x) / view.zoom, y: (rect.top - parent.top - view.y) / view.zoom, width: rect.width / view.zoom, height: rect.height / view.zoom };
        });
        if (!points.length) {
            setView({ zoom: 1, x: el.clientWidth / 2 - 360, y: el.clientHeight / 2 - 280 });
            return;
        }
        const left = Math.min(...points.map(point => point.x)) - 52;
        const top = Math.min(...points.map(point => point.y));
        const right = Math.max(...points.map(point => point.x + point.width + 52));
        const bottom = Math.max(...points.map(point => point.y + point.height));
        const width = Math.max(1, right - left);
        const height = Math.max(1, bottom - top);
        const zoom = Math.max(.01, Math.min(1, Math.max(1, el.clientWidth - 160) / width, Math.max(1, el.clientHeight - 160) / height));
        setView({ zoom, x: (el.clientWidth - width * zoom) / 2 - left * zoom, y: (el.clientHeight - height * zoom) / 2 - top * zoom });
    };
    useEffect(() => {
        try { restoredView.current = !!sessionStorage.getItem('space-view-' + client.id); } catch {}
        const frame = requestAnimationFrame(() => {
            const match = /^#node-(\d+)$/.exec(window.location.hash);
            const node = match && nodes.find(n => n.id === Number(match[1]));
            const el = viewport.current;
            if (!el) return;
            if (node) setView({ zoom: 1, x: el.clientWidth / 2 - node.x - 130, y: el.clientHeight / 2 - node.y - 80 });
            else if (!restoredView.current) fitSpaceView();
        });
        return () => cancelAnimationFrame(frame);
    }, [client.id]);
    const arrangeAll = () => {
        if (arranging || motionActive.current || !viewport.current) return;
        const elements = Array.from(viewport.current.querySelectorAll<HTMLElement>('[data-space-target]'));
        if (!elements.length) return;
        // ponytail: connected-first grid; use a graph layout engine when routed lanes are required.
        const linked = new Set(connections.flatMap(c => [c.source_id, c.target_id]));
        elements.sort((a, b) => Number(linked.has(Number(b.dataset.spaceTarget?.split(':')[1]))) - Number(linked.has(Number(a.dataset.spaceTarget?.split(':')[1]))));
        const columns = Math.max(1, Math.ceil(Math.sqrt(elements.length * viewport.current.clientWidth / viewport.current.clientHeight)));
        const width = Math.max(...elements.map(e => e.offsetWidth)) + 140;
        const height = Math.max(...elements.map(e => e.offsetHeight)) + 100;
        const next: Record<number, { x: number; y: number }> = {}, taskNext = { ...taskPositions };
        const changes: { node: Node; point: { x: number; y: number } }[] = [];
        elements.forEach((element, index) => {
            const [kind, id] = element.dataset.spaceTarget!.split(':');
            const point = { x: 100 + index % columns * width, y: 80 + Math.floor(index / columns) * height };
            if (kind === 'task') taskNext[Number(id)] = point;
            else { next[Number(id)] = point; const node = nodes.find(n => n.id === Number(id)); if (node) changes.push({ node, point }); }
        });
        setArranging(true);
        const finish = () => { fitAfterArrange.current = true; setPositions(next); setTaskPositions(taskNext); setArrangePreview(null); motionActive.current = false; };
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) finish();
        else {
            motionActive.current = true;
            const moves = elements.map(element => {
                const key = element.dataset.spaceTarget!;
                const [kind, id] = key.split(':');
                return { key, x: element.offsetLeft, y: element.offsetTop, to: (kind === 'task' ? taskNext : next)[Number(id)] };
            });
            const start = performance.now();
            const frame = (now: number) => {
                const progress = Math.min(1, (now - start) / 320);
                if (progress === 1) { finish(); return; }
                const t = 1 - Math.pow(1 - progress, 3);
                setArrangePreview(Object.fromEntries(moves.map(({ key, x, y, to }) => [key, { x: x + (to.x - x) * t, y: y + (to.y - y) * t }])));
                arrangeFrame.current = requestAnimationFrame(frame);
            };
            arrangeFrame.current = requestAnimationFrame(frame);
        }
        try { localStorage.setItem('space-task-positions-' + client.id, JSON.stringify(taskNext)); } catch { window.alert('Task layout could not be saved locally.'); }
        const persist = (index: number) => {
            const change = changes[index];
            if (!change) { setArranging(false); return; }
            router.put(base + '/nodes/' + change.node.id, change.point, { preserveState: true, preserveScroll: true, showProgress: false, onSuccess: () => persist(index + 1), onError: () => { setArranging(false); window.alert('Layout partially saved. Retry Auto arrange before leaving.'); } });
        };
        persist(0);
    };
    useEffect(() => { if (!fitAfterArrange.current) return; fitAfterArrange.current = false; const frame = requestAnimationFrame(fitSpaceView); return () => cancelAnimationFrame(frame); }, [positions]);
    const arrivalFromRight = () => {
        if (!pulse) return false;
        const from = pulse.reverse ? pulse.kind + ':' + pulse.target : 'node:' + pulse.source;
        const to = pulse.reverse ? 'node:' + pulse.source : pulse.kind + ':' + pulse.target;
        const source = viewport.current?.querySelector<HTMLElement>('[data-space-target="' + from + '"]');
        const target = viewport.current?.querySelector<HTMLElement>('[data-space-target="' + to + '"]');
        return !!source && !!target && source.offsetLeft > target.offsetLeft;
    };
    useEffect(() => {
        try { sessionStorage.setItem('space-view-' + client.id, JSON.stringify(view)); } catch {}
    }, [client.id, view]);
    const save = (node: Node, values: Record<string, string | number | null>) => {
        const previous = saves.current.get(node.id) || Promise.resolve();
        const request = previous.catch(() => {}).then(async () => {
            await axios.put(base + '/nodes/' + node.id, values, { headers: { Accept: 'application/json' } });
            setNodes(current => current.map(item => item.id === node.id ? { ...item, ...values } as Node : item));
        });
        saves.current.set(node.id, request);
        request.catch(() => window.alert('Save failed. Your changes are still visible; retry before leaving.')).finally(() => { if (saves.current.get(node.id) === request) saves.current.delete(node.id); });
    };
    const connectTask = (node: Node, taskId: number | null) => {
        if (node.task_id === taskId) return;
        axios.put(base + '/nodes/' + node.id + '/history-task', { expected: node.task_id, task_id: taskId }, { headers: { Accept: 'application/json' } }).then(() => {
            setNodes(current => current.map(item => item.id === node.id ? { ...item, task_id: taskId } : item));
            setHistory(h => [...h.slice(0, historyIndex), { id: node.id, taskConnection: { before: node.task_id, after: taskId }, before: '', after: '' }]); setHistoryIndex(historyIndex + 1);
        }).catch(() => { setPulse(null); window.alert('Could not save connection. Please retry.'); });
    };
    const add = (kind: 'text' | 'link' | 'file' | 'reference' | 'note' | 'comment' | 'list', file?: File) => {
        const data: Record<string, string | number | File> = { kind, x: Math.round(((viewport.current?.clientWidth || 800) / 2 - view.x) / view.zoom - 130), y: Math.round(((viewport.current?.clientHeight || 600) / 2 - view.y) / view.zoom - 80) };
        if (file) data.file = file;
        router.post(`${base}/nodes`, data, { preserveState: true, showProgress: false, preserveScroll: true, onError: errors => window.alert(Object.values(errors).join(" ") || "Save failed. Keep this board open and retry your change.") });
    };
    const finishWire = (node: Node, side: 'left' | 'right', kind: string, id: number) => {
        if (kind === 'task' && node.task_id !== id) { connectTask(node, id); setPulse({ source: node.id, target: id, kind: 'task', color: node.wire_color || '#a78bfa', reverse: false }); }
        if (kind === 'node' && id !== node.id) {
            const source = side === 'left' ? id : node.id, target = side === 'left' ? node.id : id;
            if (connections.some(c => c.source_id === source && c.target_id === target)) return;
            setPulse({ source, target, kind: 'node', color: node.wire_color || '#a78bfa', reverse: side === 'left' });
            axios.post(base + '/connections', { source_id: source, target_id: target }, { headers: { Accept: 'application/json' } }).then(response => {
                setConnections(current => [...current.filter(c => c.id !== response.data.id), response.data]);
                setHistory(h => [...h.slice(0, historyIndex), { id: source, connection: { source, target, created: true }, before: '', after: '' }]); setHistoryIndex(historyIndex + 1);
            }).catch(() => { setPulse(null); window.alert('Could not save connection. Please retry.'); });
        }
    };
    const connect = (event: React.PointerEvent, node: Node, side: 'left' | 'right' = 'right', taskId?: number) => {
        if (!canEdit || motionActive.current || event.button !== 0) return; if (hand) setHand(false);
        event.preventDefault(); event.stopPropagation();
        const rect = viewport.current!.getBoundingClientRect();
        const pointerId = event.pointerId;
        const point = (e: PointerEvent) => ({ x: (e.clientX - rect.left - view.x) / view.zoom, y: (e.clientY - rect.top - view.y) / view.zoom });
        let moved = false; const startX = event.clientX, startY = event.clientY;
        const move = (e: PointerEvent) => { if (e.pointerId !== pointerId) return; moved = Math.hypot(e.clientX - startX, e.clientY - startY) > 5; setWire({ id: node.id, side, ...point(e) }); };
        const up = (e: PointerEvent) => {
            window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); setWire(null);
            if (e.type === 'pointercancel' || gesturing.current) return; if (!moved) { setPendingWire({ id: node.id, side, task: !!taskId }); return; }
            const target = Array.from(viewport.current?.querySelectorAll<HTMLElement>('[data-space-target]') || []).reverse().find(element => {
                const rect = element.getBoundingClientRect();
                const tolerance = 52 * view.zoom;
                return e.clientX >= rect.left - tolerance && e.clientX <= rect.right + tolerance && e.clientY >= rect.top - tolerance && e.clientY <= rect.bottom + tolerance && element.dataset.spaceTarget !== (taskId ? `task:${taskId}` : `node:${node.id}`);
            });
            if (!target) { if (!moved) setPendingWire({ id: node.id, side, task: !!taskId }); return; }
            const [kind, rawId] = (target.dataset.spaceTarget || '').split(':');
            const id = Number(rawId);
            setPendingWire(null); if (taskId) { const targetNode = nodes.find(n => n.id === id); if (kind === 'node' && targetNode) { connectTask(targetNode, taskId); setPulse({ source: targetNode.id, target: taskId, kind: 'task', color: targetNode.wire_color || '#a78bfa', reverse: true }); } } else finishWire(node, side, kind, id);
        };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up, { once: true });
    };
    const drag = (event: React.PointerEvent, node: Node) => {
        if (!canEdit || motionActive.current || hand || event.button !== 0) return;
        event.preventDefault(); event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        const start = arrangePreview?.[`node:${node.id}`] || positions[node.id] || node;
        const sx = event.clientX, sy = event.clientY, pointerId = event.pointerId;
        let next = { x: start.x, y: start.y };
        const move = (e: PointerEvent) => { if (gesturing.current || e.pointerId !== pointerId) return; next = { x: Math.round(start.x + (e.clientX - sx) / view.zoom), y: Math.round(start.y + (e.clientY - sy) / view.zoom) }; setPositions(p => ({ ...p, [node.id]: next })); };
        const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); if (next.x !== start.x || next.y !== start.y) { setHistory(h => [...h.slice(0, historyIndex), { id: node.id, before: { x: start.x, y: start.y }, after: next }]); setHistoryIndex(historyIndex + 1); save(node, next); } };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up, { once: true });
    };
    const replayMove = (redo: boolean) => {
        const index = redo ? historyIndex : historyIndex - 1;
        const action = history[index];
        if (!action) return;
        if (action.taskConnection) { const c = action.taskConnection; router.put(`${base}/nodes/${action.id}/history-task`, { expected: redo ? c.before : c.after, task_id: redo ? c.after : c.before }, { preserveState: true, showProgress: false, preserveScroll: true, onSuccess: () => setHistoryIndex(redo ? index + 1 : index) }); return; }
        if (action.connection) { const c = action.connection; router.put(`${base}/connections/history`, { source_id: c.source, target_id: c.target, present: redo ? c.created : !c.created }, { preserveState: true, showProgress: false, preserveScroll: true, onSuccess: () => setHistoryIndex(redo ? index + 1 : index) }); return; }
        const point = redo ? action.after : action.before;
        if (typeof point === 'string') { const expected = redo ? action.before : action.after; router.put(`${base}/nodes/${action.id}/history-content`, { expected: expected as string, content: point }, { preserveState: true, showProgress: false, preserveScroll: true, onSuccess: () => setHistoryIndex(redo ? index + 1 : index) }); return; }
        if (action.task) {
            setTaskPositions(p => { const result = { ...p, [action.id]: point }; try { localStorage.setItem(`space-task-positions-${client.id}`, JSON.stringify(result)); } catch {} return result; });
        } else {
            const node = nodes.find(n => n.id === action.id);
            if (!node) return;
            const expected = (redo ? action.before : action.after) as { x: number; y: number };
            router.put(`${base}/nodes/${node.id}/history-position`, { expected_x: expected.x, expected_y: expected.y, ...point }, { preserveState: true, showProgress: false, preserveScroll: true, onSuccess: () => { setPositions(p => ({ ...p, [node.id]: point })); setHistoryIndex(redo ? index + 1 : index); } });
            return;
        }
        setHistoryIndex(redo ? index + 1 : index);
    };
    const dragDraft = (event: React.PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) return;
        event.preventDefault(); event.stopPropagation();
        const start = draftPosition, sx = event.clientX, sy = event.clientY, pointerId = event.pointerId;
        event.currentTarget.setPointerCapture(pointerId);
        const move = (e: PointerEvent) => { if (e.pointerId === pointerId) setDraftPosition({ x: Math.round(start.x + (e.clientX - sx) / view.zoom), y: Math.round(start.y + (e.clientY - sy) / view.zoom) }); };
        const up = (e: PointerEvent) => { if (e.pointerId !== pointerId) return; window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    };
    const pan = (event: React.PointerEvent<HTMLDivElement>) => {
        if (gesturing.current || event.button !== 0 || (!hand && (event.target as Element).closest('input,textarea,select,button,a,[contenteditable=true],.space-node,.space-task-node,.space-link-hit'))) return;
        event.preventDefault();
        const start = view, sx = event.clientX, sy = event.clientY, pointerId = event.pointerId;
        setPanning(true);
        const move = (e: PointerEvent) => { if (gesturing.current || e.pointerId !== pointerId) return; setView(v => ({ ...v, x: start.x + e.clientX - sx, y: start.y + e.clientY - sy })); };
        const up = () => { setPanning(false); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up, { once: true });
    };
    const dragTask = (event: React.PointerEvent, id: number, index: number) => {
        if (!canEdit || motionActive.current || hand || event.button !== 0) return;
        event.preventDefault(); event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        const start = taskPositions[id] || { x: 740, y: 65 + index * 170 }, sx = event.clientX, sy = event.clientY, pointerId = event.pointerId;
        let next = start;
        const move = (e: PointerEvent) => { if (gesturing.current || e.pointerId !== pointerId) return; next = { x: Math.round(start.x + (e.clientX - sx) / view.zoom), y: Math.round(start.y + (e.clientY - sy) / view.zoom) }; setTaskPositions(p => ({ ...p, [id]: next })); };
        const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); if (next.x !== start.x || next.y !== start.y) { setHistory(h => [...h.slice(0, historyIndex), { id, task: true, before: start, after: next }]); setHistoryIndex(historyIndex + 1); } setTaskPositions(p => { const result = { ...p, [id]: next }; try { localStorage.setItem(`space-task-positions-${client.id}`, JSON.stringify(result)); } catch {} return result; }); };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up, { once: true });
    };
    useEffect(() => {
        const el = viewport.current;
        if (!el) return;
        const wheel = (event: WheelEvent) => {
            if ((event.target as Element).closest('.calendar-person-options')) return;
            event.preventDefault();
            if (event.ctrlKey || event.metaKey) {
                const rect = el.getBoundingClientRect();
                const cx = event.clientX - rect.left, cy = event.clientY - rect.top;
                setView(v => { const scale = Math.max(.01, Math.min(2, v.zoom * Math.exp(-event.deltaY * .01))); return { zoom: scale, x: cx - (cx - v.x) * scale / v.zoom, y: cy - (cy - v.y) * scale / v.zoom }; });
            } else setView(v => ({ ...v, x: v.x - event.deltaX, y: v.y - event.deltaY }));
        };
        el.addEventListener('wheel', wheel, { passive: false });
        return () => el.removeEventListener('wheel', wheel);
    }, []);
    useEffect(() => {
        const key = (event: KeyboardEvent) => {
            if (event.defaultPrevented || (event.target as HTMLElement)?.closest('input,textarea,select,[contenteditable=true],[role=dialog],[role=listbox],[role=menu]')) return;
            const k = event.key.toLowerCase(), mod = event.ctrlKey || event.metaKey;
            if (event.repeat) return;
            if (k === 'escape') { setMenu(null); setLinkMenu(null); setHelp(false); setShowTask(false); setWire(null); setPendingWire(null); return; }
            if (mod && k === 'z' && canEdit) { event.preventDefault(); replayMove(event.shiftKey); return; }
            if (mod && k === 'y' && canEdit) { event.preventDefault(); replayMove(true); return; }
            if (mod && k === '0') { event.preventDefault(); fitSpaceView(); return; }
            if (mod || event.altKey) return;
            if (k === '?') { event.preventDefault(); setHelp(v => !v); }
            if (k === 'h') setHand(true);
            if (k === 'v') setHand(false);
            if (k === 'f') { event.preventDefault(); fitSpaceView(); }
            if (k === '+' || k === '=') { event.preventDefault(); zoom(1.2); }
            if (k === '-') { event.preventDefault(); zoom(1 / 1.2); }
            if (canEdit && k === 't') add('text');
            if (canEdit && k === 'r') add('reference');
            if (canEdit && canCreateTask && k === 'n') setShowTask(v => !v);
            if (canEdit && k === 'a' && event.shiftKey) { event.preventDefault(); arrangeAll(); }
        };
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    });
    useEffect(() => {
        const el = viewport.current;
        if (!el) return;
        let gesture: { view: typeof view; point: { x: number; y: number; distance: number } } | null = null;
        const point = (touches: TouchList) => {
            const rect = el.getBoundingClientRect(), a = touches[0], b = touches[1];
            return { x: (a.clientX + b.clientX) / 2 - rect.left, y: (a.clientY + b.clientY) / 2 - rect.top, distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) };
        };
        const start = (e: TouchEvent) => {
            if (e.touches.length === 2 && !(e.target as Element).closest('.space-task-form,.space-node-body,.space-task-edit')) { e.preventDefault(); clearTimeout(longPress.current); gesturing.current = true; gesture = { view: viewRef.current, point: point(e.touches) }; setWire(null); }
        };
        const move = (e: TouchEvent) => { if (gesture && e.touches.length === 2) { e.preventDefault(); setView(pinchView(gesture.view, gesture.point, point(e.touches))); } };
        const end = (e: TouchEvent) => { if (!e.touches.length) { gesturing.current = false; gesture = null; } };
        el.addEventListener('touchstart', start, { passive: false }); el.addEventListener('touchmove', move, { passive: false }); el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
        return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end); };
    }, []);
    const zoom = (amount: number) => setView(v => {
        const scale = Math.max(.01, Math.min(2, v.zoom * amount));
        const cx = (viewport.current?.clientWidth || 0) / 2, cy = (viewport.current?.clientHeight || 0) / 2;
        return { zoom: scale, x: cx - (cx - v.x) * scale / v.zoom, y: cy - (cy - v.y) * scale / v.zoom };
    });
    return <AuthenticatedLayout title={`${client.name} Space`}><div className="space-shell" style={{ '--space-vignette': String(Math.max(.25, Math.min(.8, .28 + view.zoom * .3))), '--space-grid-size': Math.max(18, Math.min(60, 36 * view.zoom)) + 'px' } as React.CSSProperties}>
        <div className="space-header"><div><a className="space-back" href="/clients-calendar/spaces"><Icon name="chevron-left" size={16} strokeWidth={1.75} /> Spaces</a><h1>{client.name}</h1><p>Content ideas connected to calendar tasks</p></div></div>

        {pendingWire && <div className="space-connect-hint" role="status">Select another card to connect. <button onClick={() => setPendingWire(null)}>Cancel</button></div>}<div ref={viewport} className={`space-viewport${panning ? ' is-panning' : ''}${hand ? ' is-hand' : ''}`} onPointerDown={pan} onClickCapture={e => {
            if (!pendingWire || hand) return;
            const element = (e.target as Element).closest<HTMLElement>('[data-space-target]');
            if (!element) return;
            const [kind, rawId] = element.dataset.spaceTarget!.split(':');
            if (kind === 'node' && !pendingWire.task && Number(rawId) === pendingWire.id) return;
            if (kind === 'task' && pendingWire.task && nodes.find(n => n.id === pendingWire.id)?.task_id === Number(rawId)) return;
            const source = nodes.find(n => n.id === pendingWire.id);
            if (source && pendingWire.task && source.task_id && kind === 'node') { const target = nodes.find(n => n.id === Number(rawId)); if (target) { connectTask(target, source.task_id); setPulse({ source: target.id, target: source.task_id, kind: 'task', color: target.wire_color || '#a78bfa', reverse: true }); } } else if (source && !pendingWire.task) finishWire(source, pendingWire.side, kind, Number(rawId));
            setPendingWire(null); e.preventDefault(); e.stopPropagation();
        }} onPointerDownCapture={e => {
            if (hand && !(e.target as Element).closest('button.space-anchor,.space-task-form')) { e.stopPropagation(); pan(e); return; }
            if (e.pointerType !== 'touch' || !canEdit) return;
            const target = e.target as HTMLElement;
            if (target.closest('input,textarea,select,button,a,[contenteditable=true]')) return;
            const node = target.closest<HTMLElement>('[data-space-target^="node:"]');
            const line = target.closest<SVGPathElement>('.space-link-hit');
            const x = e.clientX, y = e.clientY;
            clearTimeout(longPress.current);
            longPress.current = setTimeout(() => { if (gesturing.current) return; if (node) setMenu({ id: Number(node.dataset.spaceTarget!.split(':')[1]), x, y }); else if (line) line.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: x, clientY: y })); }, 550);
        }} onPointerMoveCapture={() => clearTimeout(longPress.current)} onPointerUpCapture={() => clearTimeout(longPress.current)} onPointerCancelCapture={() => clearTimeout(longPress.current)}>
{!nodes.length && <div className="space-empty"><h2>Your space is ready</h2><p>{canEdit ? 'Add text, files or links, then connect them to a task.' : 'No ideas have been added yet.'}</p></div>}
        <div className="space-canvas" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>
        {showTask && <form className="space-task-form space-task-draft" style={{ left: draftPosition.x, top: draftPosition.y, right: "auto", transform: "none" }} onPointerDown={e => e.stopPropagation()} onSubmit={e => { e.preventDefault(); if (!task.client_id || !task.user_id) { window.alert('Select a client and employee.'); return; } router.post(`${base}/tasks`, task, { preserveState: true, showProgress: false, preserveScroll: true, onSuccess: () => setShowTask(false) }); }}><div className="space-task-draft-handle" onPointerDown={dragDraft} title="Drag to move"><Icon name="calendar" size={16} /><strong>New task</strong><span aria-hidden="true">⋮⋮</span></div><CalendarPersonPicker label="Client" value={task.client_id} options={[{ id: '', name: 'Client' }, ...clients.map(v => ({ id: String(v.id), name: v.name, image: v.main_logo_url }))]} onChange={client_id => setTask({ ...task, client_id })}/><CalendarPersonPicker label="Employee" value={task.user_id} options={[{ id: '', name: 'Employee' }, ...employees.map(v => ({ id: String(v.id), name: v.name, image: v.avatar_url || '/clients-calendar/images/user-placeholder.svg' }))]} onChange={user_id => setTask({ ...task, user_id })}/><WorkTypePicker value={task.work_type_id} onChange={work_type_id => setTask({ ...task, work_type_id })} options={workTypes} /><input required aria-label="Date" type="date" value={task.date} onChange={e => setTask({ ...task, date: e.target.value })}/><button>Create</button><button type="button" onClick={() => setShowTask(false)}>Cancel</button></form>}
            <svg className={`space-lines${cut ? ' is-cut' : ''}`} aria-label="Board connections">{nodes.filter(n => n.kind !== 'task' && n.task_id && !hiddenTasks.includes(n.task_id) && tasks.some(t => t.id === n.task_id)).map(n => { const p = arrangePreview?.[`node:${n.id}`] || positions[n.id] || n; const i = tasks.findIndex(t => t.id === n.task_id); const target = arrangePreview?.[`task:${n.task_id}`] || taskPositions[n.task_id!] || { x: 740, y: 65 + i * 170 }; return <g key={n.id}><path onClick={e => { if (!hand && canEdit) { e.stopPropagation(); e.currentTarget.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: e.clientX, clientY: e.clientY })); } }} className="space-link-hit" vectorEffect="non-scaling-stroke"   d={wirePath(p, target)} style={{ stroke: n.wire_color }} onContextMenu={e => { if (canEdit) { e.preventDefault(); e.stopPropagation(); setLinkMenu({ x: e.clientX, y: e.clientY, node: n.id }); } }} /><path className="space-link-visible" d={wirePath(p, target)} style={{ stroke: n.wire_color }} /></g>; })}{connections.map(c => { const a = nodes.find(n => n.id === c.source_id), b = nodes.find(n => n.id === c.target_id); if (!a || !b) return null; const p = arrangePreview?.[`node:${a.id}`] || positions[a.id] || a, q = arrangePreview?.[`node:${b.id}`] || positions[b.id] || b; return <g key={`c${c.id}`}><path onClick={e => { if (!hand && canEdit) { e.stopPropagation(); e.currentTarget.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: e.clientX, clientY: e.clientY })); } }} className="space-link-hit" vectorEffect="non-scaling-stroke"   d={wirePath(p, q)} style={{ stroke: a.wire_color }} onContextMenu={e => { if (canEdit) { e.preventDefault(); e.stopPropagation(); setLinkMenu({ x: e.clientX, y: e.clientY, connection: c.id }); } }} /><path className="space-link-visible" d={wirePath(p, q)} style={{ stroke: a.wire_color }} /></g>; })}{pulse && (() => {
                const source = nodes.find(n => n.id === pulse.source);
                const target = pulse.kind === 'task' ? taskPositions[pulse.target] || { x: 740, y: 65 + tasks.findIndex(t => t.id === pulse.target) * 170 } : positions[pulse.target] || nodes.find(n => n.id === pulse.target);
                if (!source || !target) return null;
                const path = wirePath(positions[source.id] || source, target);
                return <g className="space-link-feedback" style={{ color: pulse.color }}><path d={path} className="space-link-base" /><path d={path} pathLength={1} className={pulse.reverse ? 'space-link-energy is-reversed' : 'space-link-energy'} /></g>;
            })()}{wire && (() => { const n = nodes.find(n => n.id === wire.id); if (!n) return null; const p = n.kind === 'task' && n.task_id ? taskPositions[n.task_id] || { x: 740, y: 65 + tasks.findIndex(t => t.id === n.task_id) * 170 } : arrangePreview?.[`node:${n.id}`] || positions[n.id] || n; return <path className="space-wire-preview" d={`M ${p.x + (wire.side === 'left' ? -32 : 292)} ${p.y + 65} C ${p.x + (wire.side === 'left' ? -122 : 382)} ${p.y + 65}, ${wire.x - 90} ${wire.y}, ${wire.x} ${wire.y}`} />; })()}</svg>
            {tasks.map((t, i) => { const taskNode = nodes.find(n => n.kind === 'task' && n.task_id === t.id); if (!taskNode) return null; const p = arrangePreview?.[`task:${t.id}`] || taskPositions[t.id] || { x: 740, y: 65 + i * 170 }; return <div data-space-target={`task:${t.id}`} className={`space-task-node${connectedTarget === `task:${t.id}` ? ' is-connected' : ''}`} key={t.id} style={{ left: p.x, top: p.y, ...({ "--connection-color": pulse?.color || "#a78bfa" }) }} onPointerDown={e => { if (!(e.target as HTMLElement).closest('button, form')) dragTask(e, t.id, i); }}>{connectedTarget === `task:${t.id}` && <BorderPulse right={arrivalFromRight()} />}{canEdit && <button className="space-remove-task" aria-label="Remove task box from canvas" onPointerDown={e => e.stopPropagation()} onClick={async () => { if (await confirmDelete('Remove this box? The calendar task will remain.')) router.delete(`${base}/nodes/${taskNode.id}`, { preserveState: true, showProgress: false, preserveScroll: true, onError: errors => window.alert(Object.values(errors).join(" ") || "Save failed. Keep this board open and retry your change.") }); }}>×</button>}{(['left', 'right'] as const).map(side => canEdit ? <button key={side} type="button" className={'space-anchor ' + (side === 'left' ? 'space-anchor-in' : 'space-anchor-out') + ' space-anchor-connect'} aria-label={'Connect task from ' + side} title="Drag or select another card to connect" onPointerDown={e => connect(e, taskNode, side, t.id)}><Icon name="calendar" size={15}/></button> : <span key={side} className={'space-anchor ' + (side === 'left' ? 'space-anchor-in' : 'space-anchor-out')} aria-hidden="true"><Icon name="calendar" size={15}/></span>)}{canEdit && editingTask !== t.id && <button type="button" onClick={() => { setTaskDraft({ client_id: String(t.client_id), user_id: String(t.user_id), work_type_id: String(t.work_type_id), date: (t.scheduled_date || t.prepare_date || t.production_date || '').slice(0, 10) }); setEditingTask(t.id); }}>Edit task</button>}{editingTask === t.id && <form className="space-task-edit" onPointerDown={e => e.stopPropagation()} onSubmit={e => { e.preventDefault(); router.put(`${base}/tasks/${taskNode.id}`, taskDraft, { preserveState: true, showProgress: false, preserveScroll: true, onSuccess: () => setEditingTask(null) }); }}><label>Client<select required value={taskDraft.client_id} onChange={e => setTaskDraft({ ...taskDraft, client_id: e.target.value })}>{clients.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label><label>Employee<select required value={taskDraft.user_id} onChange={e => setTaskDraft({ ...taskDraft, user_id: e.target.value })}>{employees.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label><label>Work type<select required value={taskDraft.work_type_id} onChange={e => setTaskDraft({ ...taskDraft, work_type_id: e.target.value })}>{workTypes.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label><label>Date<input required type="date" value={taskDraft.date} onChange={e => setTaskDraft({ ...taskDraft, date: e.target.value })}/></label><button>Save</button><button type="button" onClick={() => setEditingTask(null)}>Cancel</button></form>}<strong className="space-task-person space-task-client">{t.client?.main_logo_path && <img src={`/clients-calendar/storage/${t.client.main_logo_path}`} alt="" />}{t.client?.name || 'Client'}</strong><p className="space-task-person">{t.user?.avatar_url && <img src={t.user.avatar_url} alt="" />}{t.work_type?.name || 'Task'} · {t.user?.name || 'Unassigned'}</p><p>{(t.scheduled_date || t.prepare_date || t.production_date || '').slice(0, 10)}</p></div>; })}
            {nodes.filter(node => node.kind !== 'task').map(node => { const p = arrangePreview?.[`node:${node.id}`] || positions[node.id] || node; return <div data-space-target={`node:${node.id}`} key={node.id} onContextMenu={e => { if (canEdit) { e.preventDefault(); setMenu({ id: node.id, x: e.clientX, y: e.clientY }); } }} className={`space-node${connectedTarget === `node:${node.id}` ? ' is-connected' : ''}`} style={{ left: p.x, top: p.y, ...({ "--connection-color": pulse?.color || "#a78bfa" }) }}>{connectedTarget === `node:${node.id}` && <BorderPulse right={arrivalFromRight()} />}{canEdit ? <button className="space-anchor space-anchor-in space-anchor-connect" aria-label="Drag left anchor to connect node" onPointerDown={e => connect(e, node, 'left')}><Icon name={node.kind === 'list' ? 'list' : node.kind === 'text' ? 'text' : node.kind === 'note' ? 'note' : node.kind === 'comment' ? 'comment' : 'image'} size={15} /></button> : <span className="space-anchor space-anchor-in" aria-hidden="true"><Icon name={node.kind === 'list' ? 'list' : node.kind === 'text' ? 'text' : node.kind === 'note' ? 'note' : node.kind === 'comment' ? 'comment' : 'image'} size={15} /></span>}{canEdit && <button className="space-anchor space-anchor-out" aria-label="Drag to connect node" onPointerDown={e => connect(e, node)}><Icon name={node.kind === 'list' ? 'list' : node.kind === 'text' ? 'text' : node.kind === 'note' ? 'note' : node.kind === 'comment' ? 'comment' : 'image'} size={15} /></button>}<div className="space-node-heading" onPointerDown={e => { if (!(e.target as HTMLElement).closest('button')) drag(e, node); }}><strong className="space-node-title"><Icon name={node.kind === 'list' ? 'list' : node.kind === 'text' ? 'text' : node.kind === 'note' ? 'note' : node.kind === 'comment' ? 'comment' : 'image'} size={16} />{node.title || (node.kind === 'list' ? 'List' : node.kind === 'text' ? 'Text' : node.kind === 'note' ? 'Note' : node.kind === 'comment' ? 'Comment' : 'Reference')}</strong>{canEdit && <button aria-label="Delete node" onPointerDown={e => e.stopPropagation()} onClick={async () => { if (await confirmDelete('Delete this node?')) router.delete(`${base}/nodes/${node.id}`, { preserveState: true, showProgress: false, preserveScroll: true, onError: errors => window.alert(Object.values(errors).join(" ") || "Save failed. Keep this board open and retry your change.") }); }}>×</button>}</div><div className="space-node-body">{['text', 'note', 'comment', 'list'].includes(node.kind) ? <RichText value={node.content || ''} editable={canEdit} onSave={content => { setHistory(h => [...h.slice(0, historyIndex), { id: node.id, before: node.content || '', after: content }]); setHistoryIndex(historyIndex + 1); save(node, { content }); }}/> : <>{node.file_name && <a href={`/clients-calendar/spaces/files/${node.id}`}>↓ {node.file_name}</a>}{node.kind === 'link' && <a href={node.content || '#'} target="_blank" rel="noopener noreferrer">↗ {node.content}</a>}{node.kind === 'reference' && <><div className="space-asset-gallery">{node.assets?.map(asset => <div key={asset.id} className="space-asset">{asset.kind === 'file' && /\.(png|jpe?g|gif|webp)$/i.test(asset.name) && <img src={asset.url} alt={asset.name} />}{asset.kind === 'file' && /\.(mp4|webm)$/i.test(asset.name) && <video controls src={asset.url} />}{asset.kind === 'file' && /\.(png|jpe?g|gif|webp)$/i.test(asset.name) ? null : <a href={asset.url} target="_blank" rel="noopener noreferrer">↗ {asset.name}</a>}</div>)}</div>{canEdit && <label>Files or links · either is optional<input type="file" multiple onChange={e => { const files = Array.from(e.target.files || []); if (files.length) router.post(`${base}/nodes/${node.id}/assets`, { files }, { preserveState: true, showProgress: false, preserveScroll: true, onError: errors => window.alert(Object.values(errors).join(" ") || "Save failed. Keep this board open and retry your change.") }); e.target.value = ''; }}/><small>Up to 20 files, 50 MB each.</small></label>}{canEdit && <form onSubmit={e => { e.preventDefault(); const form = e.currentTarget; const input = form.elements.namedItem('link') as HTMLInputElement; router.post(`${base}/nodes/${node.id}/assets`, { link: input.value }, { preserveState: true, showProgress: false, preserveScroll: true, onSuccess: () => form.reset(), onError: errors => window.alert(Object.values(errors).join(' ')) }); }}><input name="link" type="url" required aria-label="Reference link" placeholder="https://... (no file required)"/><button>+ Add link</button></form>}{node.content && <a href={node.content} target="_blank" rel="noopener noreferrer">↗ {node.content}</a>}</>}</>}{canEdit && <label className="space-wire-color"><span>Line color</span><input type="color" aria-label="Line color" value={node.wire_color || '#c2c2c2'} onChange={e => save(node, { wire_color: e.target.value })}/></label>}{canEdit && connections.filter(c => c.source_id === node.id).map(c => <button key={c.id} onClick={() => router.delete(`${base}/connections/${c.id}`, { preserveState: true, showProgress: false, preserveScroll: true })}>Disconnect node #{c.target_id} ×</button>)}</div></div>; })}
        </div></div>{menu && (() => { const node = nodes.find(n => n.id === menu.id); if (!node) return null; return <div className="space-context-backdrop" onClick={() => setMenu(null)}><div className="space-context" style={{ left: menu.x, top: menu.y }} onClick={e => e.stopPropagation()}><button onClick={async () => { const title = window.prompt('Node name', node.title || ''); if (title !== null) save(node, { title: title.trim() || null }); setMenu(null); }}>Rename</button>{['text', 'note', 'comment', 'list'].includes(node.kind) && <button onClick={() => { router.post(`${base}/nodes/${node.id}/duplicate`, {}, { preserveState: true, showProgress: false, preserveScroll: true, onError: errors => window.alert(Object.values(errors).join(" ") || "Save failed. Keep this board open and retry your change.") }); setMenu(null); }}>Duplicate</button>}{['text', 'note', 'comment', 'list'].includes(node.kind) && <button onClick={() => { const title = window.prompt('Library item name', node.title || ''); if (title?.trim()) router.post(`${base}/nodes/${node.id}/library`, { title: title.trim() }, { preserveState: true, showProgress: false, preserveScroll: true, onError: errors => window.alert(Object.values(errors).join(" ") || "Save failed. Keep this board open and retry your change.") }); setMenu(null); }}>Save to library</button>}<button onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/clients-calendar/spaces/${client.id}#node-${node.id}`); setMenu(null); }}>Copy node link</button>{node.task_id && <button onClick={() => { connectTask(node, null); setMenu(null); }}>Disconnect task</button>}<button onClick={async () => { if (await confirmDelete('Delete this node?')) router.delete(`${base}/nodes/${node.id}`, { preserveState: true, showProgress: false, preserveScroll: true, onError: errors => window.alert(Object.values(errors).join(" ") || "Save failed. Keep this board open and retry your change.") }); setMenu(null); }}>Delete</button></div></div>; })()}{linkMenu && <div className="space-context-backdrop" onClick={() => setLinkMenu(null)} onContextMenu={e => { e.preventDefault(); setLinkMenu(null); }} onKeyDown={e => { if (e.key === 'Escape') setLinkMenu(null); }}><div className="space-context space-cut-menu" role="menu" style={{ left: Math.max(8, Math.min(linkMenu.x - 18, window.innerWidth - 44)), top: Math.max(8, Math.min(linkMenu.y - 18, window.innerHeight - 44)) }} onClick={e => e.stopPropagation()}><button autoFocus role="menuitem" aria-label="Cut link" title="Cut link" onClick={() => { if (linkMenu.connection) router.delete(`${base}/connections/${linkMenu.connection}`, { preserveState: true, preserveScroll: true, showProgress: false, onError: () => window.alert('Could not cut link. Please retry.') }); else { const node = nodes.find(n => n.id === linkMenu.node); if (node) connectTask(node, null); } setLinkMenu(null); }}><Icon name="scissors" size={14} /></button></div></div>}{help && <div className="space-help" role="dialog" aria-label="Board shortcuts and touch gestures"><header><div><span className="space-help-eyebrow">QUICK GUIDE</span><h2>Board shortcuts</h2></div><button autoFocus aria-label="Close shortcut help" onClick={() => setHelp(false)}>×</button></header><div className="space-shortcut-grid">{[
        ['Select', ['V']], ['Pan', ['H']], ['Fit view', ['F']], ['Zoom in', ['+']], ['Zoom out', ['−']],
        ...(canEdit ? [['Text', ['T']], ['Reference', ['R']], ...(canCreateTask ? [['Task', ['N']]] : []), ['Arrange', ['Shift', 'A']], ['Undo', ['Ctrl/⌘', 'Z']], ['Redo', ['Ctrl/⌘', 'Shift', 'Z']]] : []),
        ['Close', ['Esc']],
    ].map(([label, keys]) => <div className="space-shortcut" key={label as string}><span>{label as string}</span><span className="space-shortcut-keys">{(keys as string[]).map(key => <kbd key={key}>{key}</kbd>)}</span></div>)}</div><div className="space-touch-guide"><strong>Touch</strong><span>Drag to pan · Pinch to zoom</span><span>Drag handles to link · Hold for menu</span></div></div>}<div className="space-canvas-controls">{canEdit && <>{canCreateTask && <button onClick={() => { if (!showTask) setDraftPosition({ x: Math.round(((viewport.current?.clientWidth || 800) / 2 - view.x) / view.zoom - 130), y: Math.round(((viewport.current?.clientHeight || 600) / 2 - view.y) / view.zoom - 120) }); setShowTask(!showTask); }} aria-label="Create task" title="Create task"><Icon name="calendar" /></button>}<button onClick={() => add('text')} aria-label="Add text" title="Add text"><Icon name="text" /></button><button onClick={() => add('reference')} aria-label="Add reference" title="Add reference"><Icon name="image" /></button></>}<button type="button" aria-label="Select nodes" aria-pressed={!hand} onClick={() => setHand(false)} title="Select nodes"><Icon name="pointer" /></button>{canEdit && <button type="button" title="Auto arrange and fit all items" aria-label="Auto arrange and fit all items" disabled={arranging || arrangePreview !== null} onClick={arrangeAll}><Icon name="list" /></button>}<button type="button" aria-label="Shortcuts and touch help" title="Shortcuts and touch help (?)" onClick={() => setHelp(v => !v)}><Icon name="keyboard" /></button><button type="button" className="space-exit" aria-label="Exit space" title="Exit space" onClick={() => setExitOpen(true)}><Icon name="back" /></button></div>
    <Dialog open={exitOpen} onClose={() => setExitOpen(false)} className="space-exit-dialog"><div className="space-exit-overlay" aria-hidden="true"/><div className="space-exit-center"><Dialog.Panel className="space-exit-panel"><div className="space-exit-symbol"><Icon name="back" size={20}/></div><Dialog.Title>Exit space?</Dialog.Title><Dialog.Description>Unsaved changes may be lost.</Dialog.Description><div className="space-exit-actions"><button type="button" autoFocus onClick={() => setExitOpen(false)}>Stay</button><button type="button" className="space-exit-confirm" onClick={() => router.visit('/clients-calendar/spaces')}>Exit space</button></div></Dialog.Panel></div></Dialog>
    {showAI && <div className="space-ai-panel"><button aria-label="Close Viola AI" onClick={() => setShowAI(false)}>×</button><ViolaGenerate onInsert={content => { const x = Math.round(((viewport.current?.clientWidth || 800) / 2 - view.x) / view.zoom - 130); const y = Math.round(((viewport.current?.clientHeight || 600) / 2 - view.y) / view.zoom - 80); router.post(`${base}/nodes`, { kind: 'text', content, x, y }, { preserveState: true, showProgress: false, preserveScroll: true, onSuccess: () => setShowAI(false) }); }}/></div>}{showLibrary && <div className="space-library"><strong>Library</strong>{library.length ? library.map(item => <button key={item.id} onClick={() => { const x = Math.round(((viewport.current?.clientWidth || 800) / 2 - view.x) / view.zoom - 130); const y = Math.round(((viewport.current?.clientHeight || 600) / 2 - view.y) / view.zoom - 80); router.post(`${base}/library/${item.id}`, { x, y }, { preserveState: true, showProgress: false, preserveScroll: true, onError: errors => window.alert(Object.values(errors).join(" ") || "Save failed. Keep this board open and retry your change.") }); setShowLibrary(false); }}>{item.title}</button>) : <p>No saved items.</p>}<button onClick={() => setShowLibrary(false)}>Close</button></div>}{settings && <div className="space-settings"><label><input type="checkbox" checked={grid} onChange={e => { setGrid(e.target.checked); localStorage.setItem('space-grid', e.target.checked ? 'on' : 'off'); }}/> Show canvas grid</label><button onClick={() => setSettings(false)}>Close</button></div>}</div></AuthenticatedLayout>;
}
