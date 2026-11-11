import { WelcomeBot } from './WelcomeBot';
import { connectWorkspaceAI } from '../calendar/WorkspaceAuth';
import React, { useEffect, useRef, useState } from 'react';
import { Brain, Code2, ShieldCheck, LoaderCircle, MessageSquare, History, Plus, Send, Trash2 } from 'lucide-react';
import { ChatSettings } from './ChatSettings';
import { ChatMessage, type ChatAttachment } from './ChatMessage';
import { AttachmentPreview } from './AttachmentPreview';
import { DeveloperAccess } from './DeveloperAccess';
import { Administration } from './Administration';
import { useSessionNavigation } from '../../hooks/useSessionNavigation';
import type { ViolaClient } from '../../types';

type Session = { user?: { name?: string; email?: string; role?: string; status?: string } };
type Conversation = { id: string; title: string; modelId: string };
type Model = { modelId: string; displayName: string };
type Message = { id?: string; role: string; content: string; attachments?: ChatAttachment[] };
type Memory = { path: string; version: string; content?: string };
type Revision = { id: string; version: string; createdAt: string };
type Client = { id: string; name: string; logo?: string };
type Attachment = { id: string; originalName: string; mimeType: string; processing?: boolean; processingError?: boolean };

async function api(path: string, init?: RequestInit) {
  const response = await fetch(path, init);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
  return body;
}
const json = (method: string, body: unknown): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const control = 'rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-zinc-100 outline-none focus:border-[var(--workspace-primary,#f4e8be)]/50';

export function ViolaAIIntegration({ active = true }: { workspaceClients: ViolaClient[]; active?: boolean }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [registering, setRegistering] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [savingMemoryId, setSavingMemoryId] = useState<string | null>(null);
  const [memoryNotice, setMemoryNotice] = useState('');
  const [newChatSequence, setNewChatSequence] = useState(0);

  const [section, setSection] = useSessionNavigation<'chat' | 'recent' | 'memory' | 'developer' | 'admin'>('viola_ai_section', 'chat', ['chat', 'recent', 'memory', 'developer', 'admin']);
  useEffect(() => { const open = () => setSection('admin'); window.addEventListener('viola:ai-admin', open); return () => window.removeEventListener('viola:ai-admin', open); }, []);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [models, setModels] = useState<Model[]>([]);
  const [modelId, setModelId] = useState('');
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState(''); const [clientWarning, setClientWarning] = useState(0);
  const [workspaceClients, setWorkspaceClients] = useState<ViolaClient[]>([]);
  const workspaceClient = workspaceClients.find(c => 'workspace:' + c.id === clientId);
  const selectableClients = workspaceClients.map(c => ({ id: 'workspace:' + c.id, name: c.name, logo: c.logo, source: 'Workspace clients' }));
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [memoryClientId, setMemoryClientId] = useState('');
  const [memory, setMemory] = useState<Memory | null>(null);
  const [savedMemory, setSavedMemory] = useState('');
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const requestController = useRef<AbortController | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const promptInput = useRef<HTMLTextAreaElement>(null);
  const scrollEnd = useRef<HTMLDivElement>(null);
  const clientsVersion = useRef(0);

  const rememberConversation = (id: string | null) => {
    try { if (id && session?.user?.email) sessionStorage.setItem('viola_ai_conversation', JSON.stringify({ id, email: session.user.email })); else sessionStorage.removeItem('viola_ai_conversation'); } catch { /* Navigation remains usable without storage. */ }
  };
  const refreshSession = async () => {
    setError('');
    const existing = await api('/api/auth/session', { signal: AbortSignal.timeout(12000) }).catch(() => { throw new Error('AI service is not responding. Run npm start from the workspace folder.'); });
    if (existing?.user) {
      // This protected endpoint verifies the current workspace session server-side.
      const verified = await fetch('/api/conversations', { signal: AbortSignal.timeout(12000) });
      if (verified.ok) { setSession(existing); return; }
    }
    await connectWorkspaceAI();
    const s = await api('/api/auth/session', { signal: AbortSignal.timeout(12000) });
    setSession(s?.user ? s : null);
  };
  const refreshConversations = async () => setConversations((await api('/api/conversations')).conversations);
  const refreshMemory = async () => { if (memoryClientId.startsWith('workspace:')) { const prefix = '/clients/' + memoryClientId.slice(10) + '/'; const result = await api('/api/memory'); setMemories((result.files || []).filter((file: Memory) => file.path.startsWith(prefix))); } else if (memoryClientId) { const result = await api('/api/clients/' + encodeURIComponent(memoryClientId)); setMemories(result.client.files || []); } else setMemories((await api('/api/memory')).files || []); };
  const refreshClients = async () => { const version = clientsVersion.current; const data = await api('/clients-calendar/workspace/clients'); if (version === clientsVersion.current) { setWorkspaceClients(data.clients); setClientId(current => data.clients.some((client: Client) => 'workspace:' + client.id === current) ? current : ''); } };
  const addClientToContext = (client: Client) => { clientsVersion.current++; setClients(current => [...current.filter(item => item.id !== client.id), client].sort((a, b) => a.name.localeCompare(b.name))); setClientId(client.id); };
  useEffect(() => { refreshSession().catch(e => { setSession(null); setError(e.message); }); }, []);
  useEffect(() => {
    if (!session?.user) return;
    let cancelled = false;
    api('/api/conversations').then(async (c) => {
      if (cancelled) return;
      setConversations(c.conversations);
      let saved: { id?: string; email?: string } | null = null;
      try { saved = JSON.parse(sessionStorage.getItem('viola_ai_conversation') || 'null'); } catch { /* Ignore invalid stored navigation. */ }
      if (saved?.id && saved.email && saved.email === session.user?.email && c.conversations.some((item: Conversation) => item.id === saved?.id)) {
        const { conversation } = await api(`/api/conversations/${encodeURIComponent(saved.id!)}`);
        if (!cancelled) { setConversationId(conversation.id); setMessages(conversation.messages); setModelId(conversation.modelId); }
      }
    }).catch(e => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [session]);
  useEffect(() => { if (section === 'memory' && session?.user) { setMemory(null); setSavedMemory(''); setRevisions([]); setError(''); refreshMemory().catch(e => setError(e.message)); api('/api/clients').then(data => setClients(data.clients || [])).catch(e => setError(e.message)); refreshClients().catch(e => setError(e.message)); } }, [section, session, memoryClientId]);
  useEffect(() => { if (section === 'chat' && session?.user) { let cancelled = false; api('/api/models').then(data => { if (!cancelled) { setModels(data.models); setModelId(current => data.models.some((model: Model) => model.modelId === current) ? current : data.models[0]?.modelId || ''); } }).catch(e => { if (!cancelled) setError(e.message); }); refreshClients().catch(e => { if (!cancelled) setError(e.message); }); return () => { cancelled = true; }; } }, [section, session]);
  useEffect(() => { if (session?.user && section === 'admin' && session.user.role !== 'SUPER_ADMIN') setSection('chat'); }, [section, session]);
  useEffect(() => { scrollEnd.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);
  useEffect(() => { if (promptInput.current && !prompt) promptInput.current.style.height = ''; }, [prompt]);
  useEffect(() => {
    const pending = attachments.filter(attachment => attachment.processing);
    if (!pending.length) return;
    let cancelled = false;
    const timer = window.setInterval(() => { void Promise.all(pending.map(async attachment => {
      try {
        const data = await api(`/api/uploads/${encodeURIComponent(attachment.id)}?meta=true`);
        if (!cancelled && !data.attachment.processing) setAttachments(current => current.map(item => item.id === attachment.id ? { ...item, processing: false, processingError: data.attachment.processingError } : item));
      } catch { /* Keep waiting; the upload remains safely stored. */ }
    })); }, 1500);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [attachments]);

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      if (registering) { const result = await api('/api/auth/signup', json('POST', { displayName, email, password })); setAuthNotice(result.message); setRegistering(false); setPassword(''); return; }
      const { csrfToken } = await api('/api/auth/csrf');
      const response = await fetch('/api/auth/callback/credentials', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Auth-Return-Redirect': '1' }, body: new URLSearchParams({ csrfToken, email, password, callbackUrl: window.location.origin, json: 'true' }) });
      const result = await response.json();
      if (!response.ok || result.url?.includes('error=')) throw new Error('Invalid credentials or account unavailable.');
      await refreshSession(); setPassword('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Sign in failed.'); } finally { setBusy(false); }
  };
  const signOut = async () => {
    try { const { csrfToken } = await api('/api/auth/csrf'); await fetch('/api/auth/signout', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Auth-Return-Redirect': '1' }, body: new URLSearchParams({ csrfToken, callbackUrl: window.location.origin, json: 'true' }) }); rememberConversation(null); setSession(null); setMessages([]); setConversationId(null); setConversations([]); setModels([]); setClients([]); setClientId(''); setAttachments([]); setMemories([]); setMemory(null); setRevisions([]); setSection('chat'); setPrompt(''); } catch (e) { setError(e instanceof Error ? e.message : 'Sign out failed.'); }
  };
  const openConversation = async (id: string) => {
    if (busy) return;
    try { setError(''); const { conversation } = await api(`/api/conversations/${encodeURIComponent(id)}`); setConversationId(id); rememberConversation(id); setMessages(conversation.messages); setModelId(conversation.modelId); setAttachments([]); setSection('chat'); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to open conversation.'); }
  };
  const newChat = () => { if (busy) return; setNewChatSequence(value => value + 1); setSection('chat'); rememberConversation(null); setConversationId(null); setMessages([]); setAttachments([]); setError(''); };
  const upload = async (files: FileList | File[] | null) => {
    if (!files?.length || busy) return;
    if (!modelId) { setError('Select a model before attaching files.'); return; }
    if (attachments.length + files.length > 5) { setError('You can attach up to five files.'); return; }
    setBusy(true); setError('');
    try {
      let id = conversationId;
      if (!id) { const created = await api('/api/conversations', json('POST', { title: 'Attachment workspace', modelId })); id = created.conversation.id; setConversationId(id); rememberConversation(id); await refreshConversations(); }
      for (const file of Array.from(files)) { const form = new FormData(); form.append('file', file); form.append('conversationId', id!); const result = await api('/api/uploads', { method: 'POST', body: form }); setAttachments(current => [...current, result.attachment]); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Upload failed.'); } finally { setBusy(false); if (fileInput.current) fileInput.current.value = ''; }
  };
  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(event.clipboardData.items).filter(item => item.kind === 'file').map(item => item.getAsFile()).filter((file): file is File => file !== null);
    if (!files.length) return;
    if (!event.clipboardData.getData('text/plain')) event.preventDefault();
    void upload(files);
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); if (!selectableClients.some(client => client.id === clientId)) { setClientWarning(value => value + 1); return; } const text = prompt.trim() || (attachments.length ? 'Please analyze the attached file(s).' : ''); if (!text || !modelId || busy || attachments.some(a => a.processing || (a.processingError && !a.mimeType.startsWith('image/')))) return;
    setError(''); setBusy(true); setPrompt(''); const base = [...messages, { role: 'user', content: text, attachments }]; setMessages([...base, { role: 'assistant', content: '' }]);
    try {
      requestController.current = new AbortController();
      const response = await fetch('/api/chat', { ...json('POST', { conversationId, message: text, modelId, clientId: workspaceClient ? undefined : clientId || undefined, workspaceContext: workspaceClient ? { id: String(workspaceClient.id), name: workspaceClient.name, description: workspaceClient.description, industry: workspaceClient.industry, location: workspaceClient.location, website: workspaceClient.website, social: workspaceClient.social, brief: workspaceClient.brief } : undefined, attachmentIds: attachments.map(a => a.id) }), signal: requestController.current.signal });
      if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.error || 'Chat request failed.'); }
      if (!response.body) throw new Error('No response stream.');
      const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = ''; let output = ''; let finished = false;
      while (true) {
        const { done, value } = await reader.read(); if (done) break;
        buffer += decoder.decode(value, { stream: true }); const lines = buffer.split('\n'); buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          let event: any; try { event = JSON.parse(line.slice(5).trim()); } catch { continue; }
          if (event.type === 'init' && event.conversationId) { setConversationId(event.conversationId); rememberConversation(event.conversationId); setAttachments([]); }
          if (event.type === 'client_created' && event.client?.id && event.client?.name) { addClientToContext(event.client); }
          if (event.type === 'content') { output += event.delta; setMessages([...base, { role: 'assistant', content: output }]); }
          if (event.type === 'error') throw new Error(event.error || 'The AI provider returned an error.');
          if (event.type === 'done') { finished = true; setMessages([...base, { id: event.messageId, role: 'assistant', content: output }]); }
        }
      }
      if (!finished) throw new Error('The response was interrupted before completion.');
      setAttachments([]); await refreshConversations(); await refreshClients().catch(() => setError('Could not refresh clients. Open chat settings to retry.'));
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to send message.'); setMessages(current => current.filter((m, i) => i !== current.length - 1 || m.content)); } finally { requestController.current = null; setBusy(false); }
  };
  const saveResponseToClient = async (messageId: string) => {
    if (!clientId || workspaceClient || savingMemoryId) return;
    setSavingMemoryId(messageId); setError(''); setMemoryNotice('');
    try { const result = await api(`/api/clients/${encodeURIComponent(clientId)}/save-response`, json('POST', { messageId })); setMemoryNotice(`Saved to ${clients.find(c => c.id === clientId)?.name || 'client'}: ${result.path}`); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to save client memory.'); }
    finally { setSavingMemoryId(null); }
  };
  const openMemory = async (path: string) => { try { setError(''); if (memoryClientId && !memoryClientId.startsWith('workspace:')) { const data = await api('/api/clients/' + encodeURIComponent(memoryClientId)); const file = data.client.files.find((item: Memory) => item.path === path); if (!file) throw new Error('Memory not found.'); setMemory(file); setSavedMemory(file.content || ''); setRevisions(file.revisions || []); } else { const [data, history] = await Promise.all([api(`/api/memory?path=${encodeURIComponent(path)}`), api(`/api/memory?path=${encodeURIComponent(path)}&revisions=true`)]); setMemory(data.file); setSavedMemory(data.file.content || ''); setRevisions(history.revisions || []); } } catch (e) { setError(e instanceof Error ? e.message : 'Unable to open memory.'); } };
  useEffect(() => { const id = new URLSearchParams(window.location.search).get('conversation'); if (id && session?.user) { setSection('chat'); void openConversation(id); } }, [session?.user?.email]);
  const deleteConversation = async (id: string) => { if (!window.confirm('Delete this conversation?')) return; try { await api(`/api/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' }); if (conversationId === id) newChat(); await refreshConversations(); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to delete conversation.'); } };
  const createMemory = () => { if (memory && (memory.content || '') !== savedMemory && !window.confirm('Discard unsaved memory changes?')) return; const path = window.prompt('Memory file name (for example notes.md):'); if (path?.trim()) { const prefix = memoryClientId.startsWith('workspace:') ? '/clients/' + memoryClientId.slice(10) + '/' : '/'; let name = path.trim().replace(/^[/]+/, ''); if (!name.endsWith('.md')) name += '.md'; if (memoryClientId.startsWith('workspace:') && (name.includes('/') || name.includes('..') || !/^[a-zA-Z0-9_.-]+$/.test(name))) { setError('Use a simple file name for client memory.'); return; } setRevisions([]); setMemory({ path: prefix + name, version: 'new', content: '' }); setSavedMemory(''); } };
  const deleteMemory = async () => { if ((memoryClientId && !memoryClientId.startsWith('workspace:')) || !memory || memory.version === 'new' || !window.confirm(`Delete ${memory.path}?`)) return; try { await api(`/api/memory?path=${encodeURIComponent(memory.path)}&if_version=${encodeURIComponent(memory.version)}`, { method: 'DELETE' }); setMemory(null); await refreshMemory(); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to delete memory.'); } };
  const restoreMemory = async (revisionId: string) => { if ((memoryClientId && !memoryClientId.startsWith('workspace:')) || !memory || !window.confirm('Restore this memory revision?')) return; try { setBusy(true); await api('/api/memory', json('POST', { action: 'restore_revision', path: memory.path, revisionId })); await refreshMemory(); await openMemory(memory.path); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to restore revision.'); } finally { setBusy(false); } };
  const saveMemory = async () => { if (!memory) return; try { setBusy(true); setError(''); await api(memoryClientId && !memoryClientId.startsWith('workspace:') ? '/api/clients/' + encodeURIComponent(memoryClientId) : '/api/memory', json(memoryClientId && !memoryClientId.startsWith('workspace:') ? 'PUT' : 'POST', { path: memory.path, content: memory.content, if_version: memory.version })); await refreshMemory(); await openMemory(memory.path); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save memory.'); } finally { setBusy(false); } };

  if (session === undefined) return <div className="flex flex-1 items-center justify-center text-zinc-400"><LoaderCircle className="animate-spin" /> <span className="ml-2" data-ui-copy="copy-700ea74bf01c">Connecting to Viola AI...</span></div>;
  if (!session?.user) return <div className="flex flex-1 items-center justify-center p-8"><div className="max-w-md space-y-4 rounded-3xl border border-white/10 p-8"><h1 className="text-xl font-bold" data-ui-copy="copy-74d64e3db154">Viola AI access</h1><p role="status" className="text-sm text-zinc-400">{error || <span data-ui-copy="copy-01ad12b437f8">{"Connecting your Workspace account…"}</span>}</p><button className={control} onClick={() => refreshSession().catch(e => setError(e.message))} data-ui-copy="copy-78e589c5a1a2">Retry connection</button></div></div>;

  if (session.user.status && session.user.status !== 'APPROVED') return <div className="flex flex-1 items-center justify-center p-6 pb-28 text-center"><div className="max-w-md space-y-4"><h1 className="text-xl font-bold">{session.user.status === 'PENDING' ? <span data-ui-copy="copy-cbc64533a746">{"Account awaiting approval"}</span> : <span data-ui-copy="copy-f01d6d339925">{"Account unavailable"}</span>}</h1><p className="text-sm text-zinc-400">{session.user.status === 'PENDING' ? <span data-ui-copy="copy-8fa0c1e6fc68">{"An administrator needs to approve your account before you can use Viola AI."}</span> : <span data-ui-copy="copy-2d9a70cd3b6a">{"Contact your administrator for access."}</span>}</p></div></div>;

  return <div className="relative flex min-h-0 flex-1 overflow-hidden bg-[var(--ui-color-16b4b4d046,#0e0e0e)] text-zinc-100 ai-studio-shell">
    <nav className="ai-tool-dock" aria-label="AI tools">
      <button type="button" aria-label="New conversation" title="New conversation" onClick={newChat}><Plus size={19}/></button>
      <button type="button" aria-label="Conversations" title="Conversations" aria-pressed={section === 'chat'} onClick={() => setSection('chat')}><MessageSquare size={19}/></button>
      <button type="button" aria-label="Recent conversations" title="Recent conversations" aria-pressed={section === 'recent'} onClick={() => setSection('recent')}><History size={19}/></button>
      <button type="button" aria-label="Memory" title="Memory" aria-pressed={section === 'memory'} onClick={() => setSection('memory')}><Brain size={19}/></button>
      <button type="button" aria-label="Developer access" title="Developer access" aria-pressed={section === 'developer'} onClick={() => setSection('developer')}><Code2 size={19}/></button>
      {session.user.role === 'SUPER_ADMIN' && <button type="button" aria-label="AI administration" title="AI administration" aria-pressed={section === 'admin'} onClick={() => setSection('admin')}><ShieldCheck size={19}/></button>}
</nav>
    <div className="flex min-w-0 min-h-0 flex-1 flex-col pb-24">
      {section === 'developer' && session.user.role !== 'SUPER_ADMIN' && <p className="px-5 py-3 text-sm text-zinc-400">Admin settings require administrator access.</p>}
      {section === 'developer' ? <DeveloperAccess isAdmin={session.user.role === 'SUPER_ADMIN'} /> : section === 'admin' ? (session.user.role === 'SUPER_ADMIN' ? <Administration /> : null) : section === 'recent' ? <section className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8"><div className="mx-auto max-w-3xl"><header className="mb-6 border-b border-white/10 pb-5"><h1 className="text-xl font-semibold tracking-tight text-white">Recent conversations</h1><p className="mt-1 text-sm text-zinc-500">Pick up where you left off.</p></header>{error && <p role="alert" className="mb-4 text-sm text-rose-400">{error}</p>}{conversations.length ? <div className="divide-y divide-white/[0.07]">{conversations.map(c => <div key={c.id} className="flex items-center gap-3 py-2"><button type="button" onClick={() => void openConversation(c.id)} className="min-w-0 flex-1 rounded-xl px-4 py-3 text-left transition hover:bg-white/[0.05]"><span className="block truncate text-sm font-medium text-zinc-200">{c.title || 'Untitled conversation'}</span><span className="mt-1 block text-xs text-zinc-500">Open conversation</span></button><button type="button" aria-label={`Delete conversation ${c.title}`} title="Delete conversation" onClick={() => void deleteConversation(c.id)} className="rounded-full p-3 text-zinc-500 transition hover:bg-rose-500/10 hover:text-rose-300"><Trash2 size={17}/></button></div>)}</div> : <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] px-5 py-12 text-center"><History size={24} className="mx-auto mb-3 text-zinc-600"/><p className="text-sm text-zinc-300">No conversations yet</p><p className="mt-1 text-xs text-zinc-500">New chats will appear here.</p></div>}</div></section> : section === 'chat' ? <>
      <div className={`min-h-0 flex-1 ${messages.length ? 'flex flex-col' : 'flex flex-col justify-center overflow-y-auto'}`}>
      <div className={messages.length ? 'min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8' : 'px-4 sm:px-8'}><div className="mx-auto max-w-3xl space-y-5">{!messages.length && <div key={newChatSequence} className="ai-welcome-enter ai-reference-welcome text-center">{active && <WelcomeBot />}<h2 className="text-2xl font-semibold tracking-tight text-zinc-100 sm:text-3xl" data-ui-copy="copy-8c2d862b5190">What can I help you with?</h2></div>}{messages.map((m, i) => <ChatMessage key={m.id || i} role={m.role} content={m.content} attachments={m.attachments} onSaveMemory={m.id && m.role === 'assistant' ? () => saveResponseToClient(m.id!) : undefined} canSaveMemory={Boolean(clientId && !workspaceClient)} savingMemory={savingMemoryId === m.id} />)}<div ref={scrollEnd}/></div></div>
      <form onSubmit={send} className={`ai-studio-composer mx-auto w-full max-w-3xl px-4 pb-4 sm:px-8 ${messages.length ? '' : 'ai-welcome-enter ai-reference-composer pt-4'}`}>{error && <p role="alert" className="mb-2 text-sm text-rose-400">{error}</p>}{memoryNotice && <p role="status" className="mb-2 text-sm text-emerald-300">{memoryNotice}</p>}<div className={`ai-composer-box ${clientWarning && !clientId ? 'ai-composer-warning' : ''} border border-white/10 bg-[var(--ui-color-364f2b7494,#1c1c1c)] px-2 py-2 shadow-lg transition-colors focus-within:border-[var(--workspace-primary,#f4e8be)]/40 ${attachments.length ? 'rounded-2xl' : 'rounded-[28px] sm:rounded-full'}`}>
        {attachments.length > 0 && <div className="flex flex-wrap gap-2 px-2 pb-2">{attachments.map(attachment => <AttachmentPreview key={attachment.id} attachment={attachment} onRemove={async () => { try { await api(`/api/uploads/${attachment.id}`, { method: 'DELETE' }); setAttachments(current => current.filter(item => item.id !== attachment.id)); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to remove attachment.'); } }}/>)}</div>}
        <div className="ai-composer-controls"><input ref={fileInput} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,.txt,.md,.markdown,.csv,.tsv,.json,.jsonl,.yaml,.yml,.xml,.html,.css,.js,.jsx,.ts,.tsx,.py,.sql,.log" className="hidden" onChange={e => upload(e.target.files)}/><button type="button" aria-label="Attach files" title="Images, PDF and UTF-8 text or code" onClick={() => fileInput.current?.click()} disabled={busy} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-200 disabled:opacity-40" data-ui-title="copy-a07001cd6be3" data-ui-aria-label="copy-21a15d0808b1"><Plus size={20}/></button><textarea ref={promptInput} readOnly={!clientId} onFocus={() => { if (!clientId) setClientWarning(value => value + 1); }} onPaste={event => { if (!clientId) { event.preventDefault(); setClientWarning(value => value + 1); return; } handlePaste(event); }} aria-label="Message Viola AI" value={prompt} onChange={e => { setPrompt(e.target.value); e.currentTarget.style.height = 'auto'; e.currentTarget.style.height = `${Math.min(e.currentTarget.scrollHeight, 128)}px`; }} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} placeholder="Ask Viola AI…" rows={1} className="max-h-32 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 text-base leading-5 text-white sm:text-sm outline-none placeholder:text-zinc-500" data-ui-placeholder="copy-a14ee1df17cd" data-ui-aria-label="copy-c5ced72399b6"/><div className="ai-composer-settings"><div key={clientWarning} className={clientWarning && !clientId ? 'ai-client-shake' : ''}><ChatSettings models={models} modelId={modelId} onModelChange={setModelId} clients={selectableClients} clientId={clientId} onClientChange={id => { setClientId(id); setClientWarning(0); }} onClientCreated={addClientToContext} refreshClients={refreshClients} canCreate={session.user.role === 'SUPER_ADMIN'} /></div></div>{busy && requestController.current ? <button type="button" onClick={() => requestController.current?.abort()} className="h-10 shrink-0 rounded-full border border-white/15 px-4 text-sm text-zinc-200" data-ui-copy="copy-0d5a4c750c56">Stop</button> : <button type="submit" aria-label="Send message" disabled={busy || (!prompt.trim() && !attachments.length) || !modelId || attachments.some(a => a.processing || (a.processingError && !a.mimeType.startsWith('image/')))} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--workspace-primary,#f4e8be)] text-zinc-950 transition hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 disabled:opacity-40" data-ui-aria-label="copy-8c18e45a46df"><Send size={16}/></button>}</div></div>{clientWarning > 0 && !clientId && <span role="alert" className="ai-composer-client-warning text-xs text-rose-300">Select a client before sending.</span>}</form></div></> : <><header className="border-b border-white/10 px-7 py-4"><div className="flex items-center justify-between"><div><h2 className="font-bold" data-ui-copy="copy-b9060b9279ee">Memory</h2><p className="text-xs text-zinc-500" data-ui-copy="copy-92572b6c1a8a">Personal and client notes for your AI context</p></div><div className="flex items-center gap-3"><label className="sr-only" htmlFor="ai-memory-client">Memory owner</label><select id="ai-memory-client" value={memoryClientId} onChange={e => { if (memory && (memory.content || '') !== savedMemory && !window.confirm('Discard unsaved memory changes?')) return; setMemoryClientId(e.target.value); }} className="rounded-xl border border-white/10 bg-[#1c1c20] px-3 py-2 text-sm text-white"><option value="">My memory</option><optgroup label="Workspace clients">{workspaceClients.map(client => <option key={client.id} value={'workspace:' + client.id}>{client.name}</option>)}</optgroup><optgroup label="AI clients">{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</optgroup></select><button onClick={createMemory} className="rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/15" data-ui-copy="copy-162bd94fd9ea">New memory</button></div></div></header>{error && <p role="alert" className="px-6 pt-3 text-sm text-rose-400">{error}</p>}<div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5 sm:flex-row"><div className="w-full shrink-0 space-y-1 sm:w-60">{memories.map(m => <button key={m.path} onClick={() => { if (memory && (memory.content || '') !== savedMemory && !window.confirm('Discard unsaved memory changes?')) return; openMemory(m.path); }} className={`w-full truncate rounded-xl px-3 py-2 text-left text-sm ${memory?.path === m.path ? 'bg-white/10' : 'text-zinc-400 hover:bg-white/5'}`}>{m.path}</button>)}</div><div className="ai-memory-editor flex min-h-[300px] flex-1 flex-col rounded-2xl border border-white/10 bg-[var(--ui-color-2c9cc2e2a2,#181818)] p-4">{memory ? <><div className="mb-3 flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold">{memory.path}</span><div className="flex gap-2"><button onClick={deleteMemory} disabled={Boolean(memoryClientId && !memoryClientId.startsWith('workspace:')) || memory.version === 'new'} title={memoryClientId && !memoryClientId.startsWith('workspace:') ? 'Client memory deletion is unavailable' : 'Delete memory'} aria-label="Delete memory" className="rounded-lg p-2 text-zinc-400 hover:text-rose-400 disabled:opacity-30" data-ui-aria-label="copy-693e214e4254"><Trash2 size={16}/></button><button onClick={saveMemory} disabled={busy} className="rounded-lg bg-[var(--workspace-primary,#f4e8be)] px-3 py-2 text-xs font-bold text-zinc-950 disabled:opacity-50" data-ui-copy="copy-b9f5dcfbd9d3">Save changes</button></div></div>{(!memoryClientId || memoryClientId.startsWith('workspace:')) && revisions.length > 0 && <div className="mb-3 flex flex-wrap gap-2"><span className="py-1 text-xs text-zinc-500" data-ui-copy="copy-d96e7d609b88">Revisions:</span>{revisions.map(r => <button key={r.id} type="button" onClick={() => restoreMemory(r.id)} className="rounded-lg border border-white/10 px-2 py-1 text-xs text-zinc-300 hover:bg-white/5" title={new Date(r.createdAt).toLocaleString()}>{r.version}</button>)}</div>}<textarea aria-label="Memory content" className="min-h-[300px] flex-1 resize-none rounded-xl bg-black/20 p-3 font-mono text-sm text-zinc-200 outline-none" value={memory.content || ''} onChange={e => setMemory({ ...memory, content: e.target.value })} data-ui-aria-label="copy-1c3f9bb2f71d"/></> : <div className="m-auto text-center"><Brain size={26} className="mx-auto mb-3 text-zinc-600"/><p className="text-sm font-medium text-zinc-300">Select a memory</p><p className="mt-1 text-xs text-zinc-500">Choose a note or create a new one.</p></div>}</div></div></>}
    </div>
  </div>;
}
