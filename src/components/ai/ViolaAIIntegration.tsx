import React, { useEffect, useRef, useState } from 'react';
import { Bot, Brain, Code2, ShieldCheck, ChevronDown, PanelLeftClose, PanelLeftOpen, SlidersHorizontal, Menu, LoaderCircle, LogOut, MessageSquare, Paperclip, Plus, Send, Trash2, X } from 'lucide-react';
import { ChatSettings } from './ChatSettings';
import { ChatMessage, type ChatAttachment } from './ChatMessage';
import { AttachmentPreview } from './AttachmentPreview';
import { DeveloperAccess } from './DeveloperAccess';
import { Administration } from './Administration';
import { DigitalArtOrb } from './DigitalArtOrb';
import { useSessionNavigation } from '../../hooks/useSessionNavigation';
import type { ViolaClient } from '../../types';
import { VIOLA_CLIENTS } from '../../data/mockData';

type Session = { user?: { name?: string; email?: string; role?: string; status?: string } };
type Conversation = { id: string; title: string; modelId: string };
type Model = { modelId: string; displayName: string };
type Message = { id?: string; role: string; content: string; attachments?: ChatAttachment[] };
type Memory = { path: string; version: string; content?: string };
type Revision = { id: string; version: string; createdAt: string };
type Client = { id: string; name: string };
type Attachment = { id: string; originalName: string; mimeType: string; processing?: boolean; processingError?: boolean };

async function api(path: string, init?: RequestInit) {
  const response = await fetch(path, init);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
  return body;
}
const json = (method: string, body: unknown): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const control = 'rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-zinc-100 outline-none focus:border-[#f4e8be]/50';

export function ViolaAIIntegration({ workspaceClients }: { workspaceClients: ViolaClient[] }) {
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
  const [orbTheme, setOrbTheme] = useState<'violet' | 'emerald' | 'gold' | 'cyan'>('violet');
  const [newChatSequence, setNewChatSequence] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [section, setSection] = useSessionNavigation<'chat' | 'memory' | 'developer' | 'admin'>('viola_ai_section', 'chat', ['chat', 'memory', 'developer', 'admin']);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [models, setModels] = useState<Model[]>([]);
  const [modelId, setModelId] = useState('');
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState('');
  const workspaceClient = clientId.startsWith('workspace:') ? workspaceClients.find(c => c.id === clientId.slice(10)) : undefined;
  const demoIds = new Set(VIOLA_CLIENTS.map(c => c.id));
  const selectableClients = [...clients.map(c => ({ ...c, source: 'AI clients' })), ...workspaceClients.filter(c => c && typeof c.id === 'string' && typeof c.name === 'string').map(c => ({ id: 'workspace:' + c.id, name: c.name, source: demoIds.has(c.id) ? 'Workspace demo clients' : 'Workspace clients' }))];
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [memory, setMemory] = useState<Memory | null>(null);
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const requestController = useRef<AbortController | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const promptInput = useRef<HTMLTextAreaElement>(null);
  const mobileMenuButton = useRef<HTMLButtonElement>(null);
  const mobileMenuClose = useRef<HTMLButtonElement>(null);
  const scrollEnd = useRef<HTMLDivElement>(null);
  const clientsVersion = useRef(0);

  const rememberConversation = (id: string | null) => {
    try { if (id && session?.user?.email) sessionStorage.setItem('viola_ai_conversation', JSON.stringify({ id, email: session.user.email })); else sessionStorage.removeItem('viola_ai_conversation'); } catch { /* Navigation remains usable without storage. */ }
  };
  const refreshSession = async () => { const s = await api('/api/auth/session'); setSession(s?.user ? s : null); };
  const refreshConversations = async () => setConversations((await api('/api/conversations')).conversations);
  const refreshMemory = async () => setMemories((await api('/api/memory')).files);
  const refreshClients = async () => { const version = clientsVersion.current; const data = await api('/api/clients'); if (version === clientsVersion.current) setClients(data.clients); };
  const addClientToContext = (client: Client) => { clientsVersion.current++; setClients(current => [...current.filter(item => item.id !== client.id), client].sort((a, b) => a.name.localeCompare(b.name))); setClientId(client.id); };
  useEffect(() => { refreshSession().catch(() => { setSession(null); setError('AI service is unavailable. Start the AI backend and database.'); }); }, []);
  useEffect(() => {
    if (!session?.user) return;
    let cancelled = false;
    const clientsVersionAtStart = clientsVersion.current;
    Promise.all([api('/api/conversations'), api('/api/models'), api('/api/clients')]).then(async ([c, m, clientsData]) => {
      if (cancelled) return;
      setConversations(c.conversations); setModels(m.models); setModelId(m.models[0]?.modelId || ''); if (clientsVersionAtStart === clientsVersion.current) setClients(clientsData.clients);
      let saved: { id?: string; email?: string } | null = null;
      try { saved = JSON.parse(sessionStorage.getItem('viola_ai_conversation') || 'null'); } catch { /* Ignore invalid stored navigation. */ }
      if (saved?.id && saved.email && saved.email === session.user?.email && c.conversations.some((item: Conversation) => item.id === saved?.id)) {
        const { conversation } = await api(`/api/conversations/${encodeURIComponent(saved.id!)}`);
        if (!cancelled) { setConversationId(conversation.id); setMessages(conversation.messages); setModelId(conversation.modelId); }
      }
    }).catch(e => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [session]);
  useEffect(() => { if (section === 'memory' && session?.user) refreshMemory().catch(e => setError(e.message)); }, [section, session]);
  useEffect(() => { if (section === 'chat' && session?.user) { api('/api/models').then(data => setModels(data.models)).catch(e => setError(e.message)); refreshClients().catch(e => setError(e.message)); } }, [section, session]);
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

  useEffect(() => { if (!mobileNavOpen) return; mobileMenuClose.current?.focus(); const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { setMobileNavOpen(false); mobileMenuButton.current?.focus(); } }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, [mobileNavOpen]);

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
    e.preventDefault(); const text = prompt.trim() || (attachments.length ? 'Please analyze the attached file(s).' : ''); if (!text || !modelId || busy || attachments.some(a => a.processing || (a.processingError && !a.mimeType.startsWith('image/')))) return;
    setError(''); setBusy(true); setPrompt(''); const base = [...messages, { role: 'user', content: text, attachments }]; setMessages([...base, { role: 'assistant', content: '' }]);
    try {
      requestController.current = new AbortController();
      const response = await fetch('/api/chat', { ...json('POST', { conversationId, message: text, modelId, clientId: workspaceClient ? undefined : clientId || undefined, workspaceContext: workspaceClient ? { name: workspaceClient.name, description: workspaceClient.description, industry: workspaceClient.industry, location: workspaceClient.location, website: workspaceClient.website, social: workspaceClient.social, brief: workspaceClient.brief } : undefined, attachmentIds: attachments.map(a => a.id) }), signal: requestController.current.signal });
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
  const openMemory = async (path: string) => { try { setError(''); const [data, history] = await Promise.all([api(`/api/memory?path=${encodeURIComponent(path)}`), api(`/api/memory?path=${encodeURIComponent(path)}&revisions=true`)]); setMemory(data.file); setRevisions(history.revisions || []); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to open memory.'); } };
  const deleteConversation = async (id: string) => { if (!window.confirm('Delete this conversation?')) return; try { await api(`/api/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' }); if (conversationId === id) newChat(); await refreshConversations(); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to delete conversation.'); } };
  const createMemory = () => { const path = window.prompt('Memory file path (for example /projects/brief.md):'); if (path?.trim()) { setRevisions([]); setMemory({ path: path.trim(), version: 'new', content: '' }); } };
  const deleteMemory = async () => { if (!memory || memory.version === 'new' || !window.confirm(`Delete ${memory.path}?`)) return; try { await api(`/api/memory?path=${encodeURIComponent(memory.path)}&if_version=${encodeURIComponent(memory.version)}`, { method: 'DELETE' }); setMemory(null); await refreshMemory(); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to delete memory.'); } };
  const restoreMemory = async (revisionId: string) => { if (!memory || !window.confirm('Restore this memory revision?')) return; try { setBusy(true); await api('/api/memory', json('POST', { action: 'restore_revision', path: memory.path, revisionId })); await refreshMemory(); await openMemory(memory.path); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to restore revision.'); } finally { setBusy(false); } };
  const saveMemory = async () => { if (!memory) return; try { setBusy(true); setError(''); await api('/api/memory', json('POST', { path: memory.path, content: memory.content, if_version: memory.version })); await refreshMemory(); await openMemory(memory.path); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save memory.'); } finally { setBusy(false); } };

  if (session === undefined) return <div className="flex flex-1 items-center justify-center text-zinc-400"><LoaderCircle className="animate-spin" /> <span className="ml-2">Connecting to Viola AI...</span></div>;
  if (!session?.user) return <div className="flex flex-1 items-center justify-center overflow-y-auto p-6 pb-28"><form onSubmit={signIn} className="w-full max-w-md space-y-5 rounded-[28px] border border-white/10 bg-[#111016] p-8 shadow-xl"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f4e8be]/10 text-[#f4e8be]"><Bot /></div><div><h1 className="text-2xl font-bold">{registering ? 'Create an AI account' : 'Sign in to Viola AI'}</h1><p className="mt-2 text-sm text-zinc-400">Use your Viola AI account to access your conversations and memory.</p></div>{error && <p role="alert" className="text-sm text-rose-400">{error}</p>}{authNotice && <p role="status" className="text-sm text-emerald-300">{authNotice}</p>}{registering && <label className="block text-sm text-zinc-300">Name<input className={`${control} mt-2 w-full`} required minLength={2} maxLength={100} value={displayName} onChange={e => setDisplayName(e.target.value)}/></label>}<label className="block text-sm text-zinc-300">Email<input className={`${control} mt-2 w-full`} type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label><label className="block text-sm text-zinc-300">Password<input className={`${control} mt-2 w-full`} type="password" autoComplete={registering ? "new-password" : "current-password"} minLength={registering ? 12 : undefined} required value={password} onChange={e => setPassword(e.target.value)} /></label><button disabled={busy} className="w-full rounded-xl bg-[#f4e8be] px-4 py-3 font-semibold text-zinc-950 disabled:opacity-50">{busy ? 'Please wait...' : registering ? 'Request account' : 'Sign in'}</button><button type="button" onClick={() => { setRegistering(!registering); setError(''); setAuthNotice(''); }} className="w-full text-sm text-zinc-400 hover:text-white">{registering ? 'Back to sign in' : 'Request an account'}</button></form></div>;

  if (session.user.status && session.user.status !== 'APPROVED') return <div className="flex flex-1 items-center justify-center p-6 pb-28 text-center"><div className="max-w-md space-y-4"><h1 className="text-xl font-bold">{session.user.status === 'PENDING' ? 'Account awaiting approval' : 'Account unavailable'}</h1><p className="text-sm text-zinc-400">{session.user.status === 'PENDING' ? 'An administrator needs to approve your account before you can use Viola AI.' : 'Contact your administrator for access.'}</p><button onClick={signOut} className="rounded-xl border border-white/15 px-4 py-2 text-sm">Sign out</button></div></div>;

  return <div className="flex min-h-0 flex-1 overflow-hidden bg-[#0a0a0b] text-zinc-100 pb-24">
    <aside className={`hidden shrink-0 flex-col sm:flex border-r border-white/10 bg-[#101015] p-2 transition-[width] duration-200 ${sidebarCollapsed ? 'w-16' : 'w-16 sm:w-64 sm:p-4'}`}>
      <div className={`mb-5 items-center gap-3 ${sidebarCollapsed ? 'hidden' : 'hidden sm:flex'}`}><span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#f4e8be]/10 text-[#f4e8be]"><Bot size={20}/></span><div><h1 className="font-bold">Viola AI</h1><p className="text-xs text-zinc-500">Creative intelligence</p></div></div>
      <button onClick={newChat} aria-label="New conversation" className={`mb-3 flex items-center justify-center gap-2 rounded-xl bg-[#f4e8be] p-3 text-sm font-bold text-zinc-950 ${sidebarCollapsed ? '' : 'sm:justify-start'}`}><Plus size={17}/><span className={sidebarCollapsed ? 'hidden' : 'hidden sm:inline'}>New conversation</span></button>
      <button aria-label="Conversations" onClick={() => setSection('chat')} className={`flex items-center gap-3 rounded-xl p-3 text-sm ${section === 'chat' ? 'bg-white/10 text-white' : 'text-zinc-400 hover:bg-white/5'}`}><MessageSquare size={17}/><span className={sidebarCollapsed ? 'hidden' : 'hidden sm:inline'}>Conversations</span></button>
      <button aria-label="Memory" onClick={() => setSection('memory')} className={`flex items-center gap-3 rounded-xl p-3 text-sm ${section === 'memory' ? 'bg-white/10 text-white' : 'text-zinc-400 hover:bg-white/5'}`}><Brain size={17}/><span className={sidebarCollapsed ? 'hidden' : 'hidden sm:inline'}>Memory</span></button>
      <button aria-label="Developer access" onClick={() => setSection('developer')} className={`flex items-center gap-3 rounded-xl p-3 text-sm ${section === 'developer' ? 'bg-white/10 text-white' : 'text-zinc-400 hover:bg-white/5'}`}><Code2 size={17}/><span className={sidebarCollapsed ? 'hidden' : 'hidden sm:inline'}>Developer access</span></button>
      {session.user.role === 'SUPER_ADMIN' && <button aria-label="AI administration" onClick={() => setSection('admin')} className={`flex items-center gap-3 rounded-xl p-3 text-sm ${section === 'admin' ? 'bg-white/10 text-white' : 'text-zinc-400 hover:bg-white/5'}`}><ShieldCheck size={17}/><span className={sidebarCollapsed ? 'hidden' : 'hidden sm:inline'}>Administration</span></button>}
      <div className={`mt-6 min-h-0 flex-1 overflow-y-auto ${sidebarCollapsed ? 'hidden' : 'hidden sm:block'}`}><p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-zinc-500">Recent conversations</p>{conversations.map(c => <div key={c.id} className="group flex items-center"><button onClick={() => openConversation(c.id)} className={`min-w-0 flex-1 truncate rounded-xl px-3 py-2.5 text-left text-sm ${conversationId === c.id ? 'bg-white/10 text-white' : 'text-zinc-400 hover:bg-white/5 hover:text-white'}`}>{c.title}</button><button aria-label={`Delete conversation ${c.title}`} onClick={() => deleteConversation(c.id)} className="rounded-lg p-2 text-zinc-500 hover:text-rose-400"><Trash2 size={14}/></button></div>)}</div>
      <button type="button" aria-label={sidebarCollapsed ? "Expand AI sidebar" : "Collapse AI sidebar"} aria-expanded={!sidebarCollapsed} onClick={() => setSidebarCollapsed(value => !value)} className="hidden rounded-xl p-3 text-zinc-400 hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-200 sm:flex">{sidebarCollapsed ? <PanelLeftOpen size={17}/> : <><PanelLeftClose size={17}/><span className="ml-3 text-sm">Collapse</span></>}</button>
      <div className="mt-auto border-t border-white/10 pt-3"><div className={`truncate px-2 text-xs text-zinc-400 ${sidebarCollapsed ? 'hidden' : 'hidden sm:block'}`}>{session.user.name || session.user.email}</div><button aria-label="Sign out" onClick={signOut} className="mt-2 flex items-center gap-3 rounded-xl p-2 text-sm text-zinc-400 hover:text-white"><LogOut size={16}/><span className={sidebarCollapsed ? 'hidden' : 'hidden sm:inline'}>Sign out</span></button></div>
    </aside>
    {mobileNavOpen && <div className="fixed inset-0 z-[1100] sm:hidden"><button type="button" aria-label="Close AI menu" onClick={() => setMobileNavOpen(false)} className="absolute inset-0 h-full w-full bg-black/70"/><nav role="dialog" aria-modal="true" aria-label="AI menu" className="relative flex h-full w-[min(19rem,86vw)] flex-col overflow-y-auto border-r border-white/10 bg-[#111116] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] shadow-2xl"><div className="mb-5 flex items-center justify-between"><div><h2 className="font-semibold text-white">Viola AI</h2><p className="text-xs text-zinc-500">Your workspace</p></div><button ref={mobileMenuClose} type="button" aria-label="Close AI menu" onClick={() => { setMobileNavOpen(false); mobileMenuButton.current?.focus(); }} className="rounded-xl p-2 text-zinc-400 hover:bg-white/10"><X size={20}/></button></div><button type="button" onClick={() => { newChat(); setMobileNavOpen(false); }} className="mb-3 flex items-center gap-3 rounded-xl bg-[#f4e8be] px-4 py-3 text-sm font-semibold text-zinc-950"><Plus size={18}/>New conversation</button>{([{id:'chat', label:'Conversations', icon:MessageSquare}, {id:'memory', label:'Memory', icon:Brain}, {id:'developer', label:'Developer access', icon:Code2}, ...(session.user.role === 'SUPER_ADMIN' ? [{id:'admin', label:'Administration', icon:ShieldCheck}] : [])] as const).map(item => <button key={item.id} type="button" onClick={() => { setSection(item.id as 'chat' | 'memory' | 'developer' | 'admin'); setMobileNavOpen(false); }} className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm ${section === item.id ? 'bg-white/10 text-white' : 'text-zinc-400'}`}><item.icon size={18}/>{item.label}</button>)}<div className="mt-5 min-h-0 flex-1 overflow-y-auto border-t border-white/10 pt-4"><p className="px-4 pb-2 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Recent conversations</p>{conversations.map(c => <button key={c.id} type="button" onClick={() => { openConversation(c.id); setMobileNavOpen(false); }} className={`block w-full truncate rounded-xl px-4 py-2.5 text-left text-sm ${conversationId === c.id ? 'bg-white/10 text-white' : 'text-zinc-400'}`}>{c.title}</button>)}</div><button type="button" onClick={() => { setMobileNavOpen(false); signOut(); }} className="mt-3 flex items-center gap-3 border-t border-white/10 px-4 py-4 text-sm text-zinc-400"><LogOut size={17}/>Sign out</button></nav></div>}
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="flex h-12 shrink-0 items-center gap-3 border-b border-white/10 px-4 sm:hidden"><button ref={mobileMenuButton} type="button" aria-label="Open AI menu" aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen(true)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 text-zinc-200"><Menu size={18}/></button><span className="min-w-0 truncate text-sm font-semibold">Viola AI</span><button type="button" onClick={newChat} aria-label="New conversation" className="ml-auto flex h-9 w-9 items-center justify-center rounded-xl bg-[#f4e8be] text-zinc-950"><Plus size={18}/></button></div>
      {section === 'developer' ? <DeveloperAccess isAdmin={session.user.role === 'SUPER_ADMIN'} /> : section === 'admin' ? (session.user.role === 'SUPER_ADMIN' ? <Administration /> : null) : section === 'chat' ? <><header className="relative z-20 flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2 sm:px-7 sm:py-3"><div className="hidden sm:block"><h2 className="font-bold">AI Studio</h2><p className="text-xs text-zinc-500">Your conversations and creative work</p></div><div className="flex min-w-0 items-center gap-2"><div className={`relative min-w-0 ${sidebarCollapsed ? '' : 'sm:hidden'}`}><select aria-label="Conversation history" value={conversationId || ''} onChange={e => e.target.value && openConversation(e.target.value)} className="h-10 w-[min(12rem,52vw)] appearance-none truncate rounded-xl border border-white/10 bg-[#17171d] pl-3 pr-8 text-xs text-zinc-100 outline-none focus-visible:outline-2 focus-visible:outline-amber-200 [color-scheme:dark]"><option value="">Recent conversations</option>{conversations.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select><ChevronDown aria-hidden="true" size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400"/></div><ChatSettings models={models} modelId={modelId} onModelChange={setModelId} clients={selectableClients} clientId={clientId} onClientChange={setClientId} onClientCreated={addClientToContext} refreshClients={refreshClients} canCreate={session.user.role === 'SUPER_ADMIN'} /></div></header>
      <div className={`min-h-0 flex-1 ${messages.length ? 'flex flex-col' : 'overflow-y-auto'}`}>
      <div className={messages.length ? 'min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8' : 'px-4 pt-5 sm:px-8'}><div className="mx-auto max-w-3xl space-y-5">{!messages.length && <div key={newChatSequence} className="ai-welcome-enter relative flex flex-col items-center overflow-hidden pt-1 text-center sm:pt-3"><div aria-hidden="true" className="pointer-events-none absolute top-4 h-64 w-64 rounded-full bg-violet-600/15 blur-3xl"/><div className="relative flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-400"><Bot size={15} className="text-violet-300"/> Viola AI Studio</div><p className="relative mt-1 hidden text-sm text-zinc-500 sm:block">A focused space for ideas and creative work.</p><div className="ai-mobile-orb relative mt-1" aria-hidden="true"><DigitalArtOrb size={190} theme={orbTheme}/></div><div aria-hidden="true" className="relative -mt-3 h-2 w-36 rounded-full bg-gradient-to-r from-transparent via-white/20 to-transparent blur-sm"/><div className="relative mt-3 flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2" aria-label="Orb color">{(['violet', 'emerald', 'gold', 'cyan'] as const).map(theme => <button key={theme} type="button" aria-label={`${theme} orb`} aria-pressed={orbTheme === theme} onClick={() => setOrbTheme(theme)} className={`h-3.5 w-3.5 rounded-full transition-transform focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-200 ${theme === 'violet' ? 'bg-violet-500' : theme === 'emerald' ? 'bg-emerald-500' : theme === 'gold' ? 'bg-amber-400' : 'bg-cyan-400'} ${orbTheme === theme ? 'scale-110 ring-2 ring-white' : 'opacity-60 hover:opacity-100'}`}/>)}</div><p className="relative mt-3 text-sm text-zinc-400">Creative engine ready</p><h2 className="relative mt-4 text-xl font-semibold tracking-tight text-white sm:text-3xl"><span className="sm:hidden">What’s on your mind?</span><span className="hidden sm:inline">What’s on your mind today?</span></h2></div>}{messages.map((m, i) => <ChatMessage key={m.id || i} role={m.role} content={m.content} attachments={m.attachments} onSaveMemory={m.id && m.role === 'assistant' ? () => saveResponseToClient(m.id!) : undefined} canSaveMemory={Boolean(clientId && !workspaceClient)} savingMemory={savingMemoryId === m.id} />)}<div ref={scrollEnd}/></div></div>
      <form onSubmit={send} className={`mx-auto w-full max-w-3xl px-4 pb-4 sm:px-8 ${messages.length ? '' : 'ai-welcome-enter pt-4'}`}>{error && <p role="alert" className="mb-2 text-sm text-rose-400">{error}</p>}{memoryNotice && <p role="status" className="mb-2 text-sm text-emerald-300">{memoryNotice}</p>}<div className={`border border-white/10 bg-[#17151f] px-2 py-2 shadow-lg transition-colors focus-within:border-violet-400/50 ${attachments.length ? 'rounded-2xl' : 'rounded-[28px] sm:rounded-full'}`}>
        {attachments.length > 0 && <div className="flex flex-wrap gap-2 px-2 pb-2">{attachments.map(attachment => <AttachmentPreview key={attachment.id} attachment={attachment} onRemove={async () => { try { await api(`/api/uploads/${attachment.id}`, { method: 'DELETE' }); setAttachments(current => current.filter(item => item.id !== attachment.id)); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to remove attachment.'); } }}/>)}</div>}
        <div className="flex min-w-0 items-end gap-1 sm:items-center"><input ref={fileInput} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,.txt,.md,.markdown,.csv,.tsv,.json,.jsonl,.yaml,.yml,.xml,.html,.css,.js,.jsx,.ts,.tsx,.py,.sql,.log" className="hidden" onChange={e => upload(e.target.files)}/><button type="button" aria-label="Attach files" title="Images, PDF and UTF-8 text or code" onClick={() => fileInput.current?.click()} disabled={busy} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-200 disabled:opacity-40"><Plus size={20}/></button><textarea ref={promptInput} onPaste={handlePaste} aria-label="Message Viola AI" value={prompt} onChange={e => { setPrompt(e.target.value); e.currentTarget.style.height = 'auto'; e.currentTarget.style.height = `${Math.min(e.currentTarget.scrollHeight, 128)}px`; }} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} placeholder="Ask Viola AI…" rows={1} className="max-h-32 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 text-base leading-5 text-white sm:text-sm outline-none placeholder:text-zinc-500"/>{busy && requestController.current ? <button type="button" onClick={() => requestController.current?.abort()} className="h-10 shrink-0 rounded-full border border-white/15 px-4 text-sm text-zinc-200">Stop</button> : <button type="submit" aria-label="Send message" disabled={busy || (!prompt.trim() && !attachments.length) || !modelId || attachments.some(a => a.processing || (a.processingError && !a.mimeType.startsWith('image/')))} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f4e8be] text-zinc-950 transition hover:bg-[#faefcb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 disabled:opacity-40"><Send size={16}/></button>}</div></div></form></div></> : <><header className="border-b border-white/10 px-7 py-4"><div className="flex items-center justify-between"><div><h2 className="font-bold">Persistent memory</h2><p className="text-xs text-zinc-500">Context saved for your future conversations</p></div><button onClick={createMemory} className="rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/15">New memory</button></div></header>{error && <p role="alert" className="px-6 pt-3 text-sm text-rose-400">{error}</p>}<div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5 sm:flex-row"><div className="w-full shrink-0 space-y-1 sm:w-60">{memories.map(m => <button key={m.path} onClick={() => openMemory(m.path)} className={`w-full truncate rounded-xl px-3 py-2 text-left text-sm ${memory?.path === m.path ? 'bg-white/10' : 'text-zinc-400 hover:bg-white/5'}`}>{m.path}</button>)}</div><div className="flex min-h-[300px] flex-1 flex-col rounded-2xl border border-white/10 bg-[#15151b] p-4">{memory ? <><div className="mb-3 flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold">{memory.path}</span><div className="flex gap-2"><button onClick={deleteMemory} disabled={memory.version === 'new'} aria-label="Delete memory" className="rounded-lg p-2 text-zinc-400 hover:text-rose-400 disabled:opacity-30"><Trash2 size={16}/></button><button onClick={saveMemory} disabled={busy} className="rounded-lg bg-[#f4e8be] px-3 py-2 text-xs font-bold text-zinc-950 disabled:opacity-50">Save changes</button></div></div>{revisions.length > 0 && <div className="mb-3 flex flex-wrap gap-2"><span className="py-1 text-xs text-zinc-500">Revisions:</span>{revisions.map(r => <button key={r.id} type="button" onClick={() => restoreMemory(r.id)} className="rounded-lg border border-white/10 px-2 py-1 text-xs text-zinc-300 hover:bg-white/5" title={new Date(r.createdAt).toLocaleString()}>{r.version}</button>)}</div>}<textarea aria-label="Memory content" className="min-h-[300px] flex-1 resize-none rounded-xl bg-black/20 p-3 font-mono text-sm text-zinc-200 outline-none" value={memory.content || ''} onChange={e => setMemory({ ...memory, content: e.target.value })}/></> : <p className="m-auto text-sm text-zinc-500">Select a memory file to view and edit it.</p>}</div></div></>}
    </div>
  </div>;
}
