import { onLive } from '../../lib/live';
import { MetaAdsSelect } from '../viola/MetaAdsSelect';
import { shouldSendOnEnter } from "./composer-input";
import { GlassButton } from '../ui/glass-button';
import { useKeyboardViewport } from '../../hooks/useKeyboardViewport';
import { SatisfyingDeleteModal } from '../common/SatisfyingDeleteModal';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { calendarEase } from './calendarMotion';
import { readChatCache, saveChatCache, setLastCachedChat, removeCachedChat } from './chat-cache';
import { observeArrival } from '../../lib/observeArrival';
import { ChatDialog } from './ChatDialog';
import { confirmDelete } from '../../lib/confirmDelete';
import { TypewriterText } from './TypewriterText';
import { WelcomeBot } from './WelcomeBot';
import { connectWorkspaceAI } from '../calendar/WorkspaceAuth';
import React, { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Brain, Code2, ShieldCheck, LoaderCircle, MessageSquare, History, Menu, Square, X, Plus, Trash2, Pencil, FileText, ImagePlus, Paperclip } from 'lucide-react';
import type { PdfFile } from './PdfPreview';
import { ChatFiles } from './ChatFiles';
import { ChatMessage, type ChatAttachment } from './ChatMessage';
import { AttachmentPreview } from './AttachmentPreview';
import { chatActivity, type ChatActivity } from './chat-activity';
import { DeveloperAccess } from './DeveloperAccess';
import { Administration } from './Administration';
import { useSessionNavigation } from '../../hooks/useSessionNavigation';
import type { ViolaClient } from '../../types';

type Session = { user?: { name?: string; email?: string; role?: string; status?: string } };
type Conversation = { id: string; title: string; modelId: string; workspaceClientId?: string | null };
type ChatAlternative = { id: string; label: string; createdAt: string };
type Model = { modelId: string; displayName: string };
type GenerationMode = 'pdf' | 'image';
const generationOptions = [
  { mode: 'pdf', label: 'Create PDF', icon: FileText },
  { mode: 'image', label: 'Create image', icon: ImagePlus },
] as const;

type Message = { renderKey?: string; id?: string; role: string; content: string; attachments?: ChatAttachment[]; activity?: ChatActivity | null; durationMs?: number };
type Memory = { path: string; version: string; content?: string };
type Revision = { id: string; version: string; createdAt: string };
type Client = { id: string; name: string; logo?: string };
type Attachment = { id: string; originalName: string; mimeType: string; processing?: boolean; processingError?: boolean };

async function aiFetch(path: string, init?: RequestInit) {
  const response = await fetch(path, init);
  if (response.status !== 401 || !path.startsWith('/api/') || path.startsWith('/api/auth/') || init?.signal?.aborted) return response;
  try { await connectWorkspaceAI(); }
  catch { return response; }
  return fetch(path, init);
}

async function api(path: string, init?: RequestInit) {
  const response = await aiFetch(path, init);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(body.error || `Request failed (${response.status})`), { status: response.status });
  return body;
}
const json = (method: string, body: unknown): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const control = 'rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-zinc-100 outline-none focus:border-[var(--workspace-primary,#f4e8be)]/50';

const PdfPreview = lazy(() => import('./PdfPreview'));

export function ViolaAIIntegration({ active = true, resetVersion = 0, canUseMemory = false, canUseDeveloper = false, clientAccount = false }: { clientAccount?: boolean; canUseMemory?: boolean; canUseDeveloper?: boolean; workspaceClients: ViolaClient[]; active?: boolean; resetVersion?: number }) {
  useKeyboardViewport(active);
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
  const [dockOpen, setDockOpen] = useState(false);
  const dock = useRef<HTMLElement>(null);
  const dockToggle = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!active) setDockOpen(false); }, [active]);
  useEffect(() => {
    if (!dockOpen) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !dock.current?.contains(event.target)) setDockOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !dock.current?.contains(document.activeElement)) return;
      event.preventDefault();
      setDockOpen(false);
      dockToggle.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [dockOpen]);
  useEffect(() => { if (section === 'recent') return observeArrival(document.body, '[data-recent-arrival]'); }, [section]);
  useEffect(() => { const open = () => setSection('admin'); window.addEventListener('viola:ai-admin', open); return () => window.removeEventListener('viola:ai-admin', open); }, []);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [models, setModels] = useState<Model[]>([]);
  const [workMode, setWorkMode] = useState(false);
  const modeDrafts = useRef<Record<string, {id: string | null; prompt: string; clientId: string; attachments: Attachment[]}>>({});
  const [composerToolsOpen, setComposerToolsOpen] = useState(false);
  const [generationMode, setGenerationMode] = useState<GenerationMode | null>(null);

  const [modelId, setModelId] = useState('');
  const availableModelId = models.find(model => model.modelId === modelId)?.modelId || models[0]?.modelId || '';

  const [clients, setClients] = useState<Client[]>([]);
  const [selectedClientId, setClientId] = useState('');
  const [workspaceClients, setWorkspaceClients] = useState<ViolaClient[]>([]);
  const clientId = selectedClientId;
  const workspaceClient = workspaceClients.find(c => 'workspace:' + c.id === clientId);
  const selectableClients = workspaceClients.map(c => ({ id: 'workspace:' + c.id, name: c.name, logo: c.logo, source: 'Workspace clients' }));
  const [conversationId, setConversationId] = useState<string | null>(null);
  const conversationIdRef = useRef<string | null>(null);
  conversationIdRef.current = conversationId;
  const [pdfPreview, setPdfPreview] = useState<PdfFile | null>(null);
  useEffect(() => setPdfPreview(null), [conversationId]);
  useEffect(() => {
    if (!pdfPreview || !active) return;
    const close = (event: Event) => { event.preventDefault(); setPdfPreview(null); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') close(event); };
    window.addEventListener('viola:ai-close-preview', close);
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('viola:ai-close-preview', close);
      window.removeEventListener('keydown', escape);
    };
  }, [pdfPreview, active]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [alternatives, setAlternatives] = useState<ChatAlternative[]>([]);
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
  const historyPane = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const [showLatest, setShowLatest] = useState(false);
  const scrollAnchor = useRef<{height:number;top:number}|null>(null);
  const [historyBefore,setHistoryBefore] = useState<string|null>(null);
  const scrollEnd = useRef<HTMLDivElement>(null);
  const clientsVersion = useRef(0);
  const chatNavigationVersion = useRef(0);
  useEffect(() => {
    const clearOnSignOut = () => {
      if (session?.user?.email) removeCachedChat(session.user.email);
      try { sessionStorage.removeItem('viola_ai_conversation'); sessionStorage.removeItem('viola_ai_chat_cache'); } catch { /* Storage may be unavailable. */ }
      requestController.current?.abort();
      setSession(null); setConversationId(null); setMessages([]);
    };
    window.addEventListener('viola:workspace-signed-out', clearOnSignOut);
    return () => window.removeEventListener('viola:workspace-signed-out', clearOnSignOut);
  }, [session?.user?.email]);

  const rememberConversation = (id: string | null) => {
    if (session?.user?.email) setLastCachedChat(session.user.email, id);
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
  const refreshAlternatives = async (id: string) => setAlternatives((await api(`/api/conversations/${encodeURIComponent(id)}/alternatives`)).alternatives || []);
  const refreshMemory = async () => { if (memoryClientId.startsWith('workspace:')) { const prefix = '/clients/' + memoryClientId.slice(10) + '/'; const result = await api('/api/memory'); setMemories((result.files || []).filter((file: Memory) => file.path.startsWith(prefix))); } else if (memoryClientId) { const result = await api('/api/clients/' + encodeURIComponent(memoryClientId)); setMemories(result.client.files || []); } else setMemories((await api('/api/memory')).files || []); };
  const refreshClients = async () => { const version = ++clientsVersion.current; const data = await api('/clients-calendar/workspace/clients'); if (version === clientsVersion.current) { setWorkspaceClients(data.clients || []); setClientId(current => data.clients.some((client: Client) => 'workspace:' + client.id === current) ? current : ''); } };
  const addClientToContext = (client: Client) => { clientsVersion.current++; setClients(current => [...current.filter(item => item.id !== client.id), client].sort((a, b) => a.name.localeCompare(b.name))); setClientId(client.id); };
  useEffect(() => { refreshSession().catch(e => { setSession(null); setError(e.message); }); }, []);
  useEffect(() => {
    if (session?.user || !error) return;
    const timer = window.setTimeout(() => refreshSession().catch(e => setError(e.message)), 15000);
    return () => window.clearTimeout(timer);
  }, [session, error]);
  useEffect(() => {
    if (session?.user || busy) return;
    const reconnect = () => {
      if (!document.hidden && navigator.onLine) void refreshSession().catch(error => setError(error.message));
    };
    window.addEventListener('online', reconnect);
    document.addEventListener('visibilitychange', reconnect);
    return () => {
      window.removeEventListener('online', reconnect);
      document.removeEventListener('visibilitychange', reconnect);
    };
  }, [session, busy]);
  useEffect(() => {
    if (!session?.user) return;
    let cancelled = false;
    const navigationVersion = chatNavigationVersion.current;
    api('/api/conversations').then(async (c) => {
      if (cancelled) return;
      setConversations(c.conversations);
      let saved: { id?: string; email?: string } | null = null;
      try { saved = JSON.parse(sessionStorage.getItem('viola_ai_conversation') || 'null') || (session.user?.email && readChatCache(session.user.email).lastId ? { id: readChatCache(session.user.email).lastId!, email: session.user.email } : null); } catch { /* Ignore invalid stored navigation. */ }
      if (chatNavigationVersion.current !== navigationVersion) return;
      if (saved?.id && saved.email && saved.email === session.user?.email && c.conversations.some((item: Conversation) => item.id === saved?.id)) {
        const { conversation, before } = await api(`/api/conversations/${encodeURIComponent(saved.id!)}?history=recent`);
        if (!cancelled && chatNavigationVersion.current === navigationVersion) { setConversationId(conversation.id); setHistoryBefore(before); setMessages(conversation.messages); setModelId(conversation.modelId); setClientId(conversation.workspaceClientId ? 'workspace:' + conversation.workspaceClientId : ''); setWorkMode(Boolean(conversation.workspaceClientId) && !clientAccount); }
      } else if (saved?.id && saved.email && saved.email === session.user?.email) {
        removeCachedChat(saved.email, saved.id);
        try { sessionStorage.removeItem('viola_ai_conversation'); sessionStorage.removeItem('viola_ai_chat_cache'); } catch { /* Storage may be unavailable. */ }
        if (!cancelled && conversationIdRef.current === saved.id) { setConversationId(null); setMessages([]); }
      }
    }).catch(e => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [session]);
  useEffect(() => {
    if (!session?.user?.email || !conversationId || busy || !messages.length) return;
    saveChatCache(session.user.email, { id: conversationId, messages, before: historyBefore, modelId, updatedAt: Date.now() });
    try { sessionStorage.setItem('viola_ai_chat_cache', JSON.stringify({ email: session.user.email, id: conversationId, messages, before: historyBefore, modelId })); } catch { /* Chat remains available from the server. */ }
  }, [session?.user?.email, conversationId, messages, historyBefore, modelId, busy]);
  useEffect(() => { if (session?.user && ((section === 'memory' && canUseMemory) || (section === 'admin' && session.user.role === 'SUPER_ADMIN'))) { setMemory(null); setSavedMemory(''); setRevisions([]); setError(''); refreshMemory().catch(e => setError(e.message)); api('/api/clients').then(data => setClients(data.clients || [])).catch(e => setError(e.message)); refreshClients().catch(e => setError(e.message)); } }, [section, session, memoryClientId, canUseMemory]);
  useEffect(() => {
    if (section !== 'chat' || !session?.user) return;
    let cancelled = false;
    let pending = false;
    let modelError: string | null = null;
    let retry: ReturnType<typeof setTimeout>;
    const loadModels = async () => {
      if (cancelled || pending || document.hidden || !navigator.onLine) return;
      pending = true;
      clearTimeout(retry);
      try {
        const data = await api('/api/models', { signal: AbortSignal.timeout(20000) });
        if (!cancelled) {
          setError(current => current === modelError ? '' : current);
          setModels(data.models);
          setModelId(current => data.models.some((model: Model) => model.modelId === current) ? current : data.models[0]?.modelId || '');
        }
      } catch (error) {
        if (!cancelled) {
          modelError = error instanceof Error ? error.message : 'Unable to load AI models.';
          setError(modelError);
          retry = setTimeout(() => void loadModels(), 10000);
        }
      } finally { pending = false; }
    };
    void loadModels();
    document.addEventListener('visibilitychange', loadModels);
    window.addEventListener('online', loadModels);
    return () => {
      cancelled = true;
      clearTimeout(retry);
      document.removeEventListener('visibilitychange', loadModels);
      window.removeEventListener('online', loadModels);
    };
  }, [section, session]);
  useEffect(() => { if (session?.user && section === 'admin' && session.user.role !== 'SUPER_ADMIN') setSection('chat'); }, [section, session]);
  useLayoutEffect(() => {
    const pane = historyPane.current;
    if (scrollAnchor.current && pane) {
      const {height,top} = scrollAnchor.current;
      scrollAnchor.current = null;
      pane.scrollTop = top + pane.scrollHeight - height;
    } else if (pane && followLatest.current) pane.scrollTop = pane.scrollHeight;
  }, [messages]);
  const composer = useCallback((form: HTMLFormElement | null) => {
    const content = form?.parentElement;
    if (!form || !content) return;
    const shell = form.closest<HTMLElement>('.ai-studio-shell');
    const observer = new ResizeObserver(() => {
      const height = form.getBoundingClientRect().height + 'px';
      content.style.setProperty('--ai-composer-height', height);
      shell?.style.setProperty('--ai-composer-height', height);
      if (followLatest.current && historyPane.current) historyPane.current.scrollTop = historyPane.current.scrollHeight;
    });
    observer.observe(form);
    if (historyPane.current?.firstElementChild) observer.observe(historyPane.current.firstElementChild);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const field = promptInput.current;
    if (!field) return;
    field.style.height = '0px';
    field.style.height = Math.min(Math.max(field.scrollHeight, 40), 120) + 'px';
  }, [prompt, section]);
  useEffect(() => {
    const pending = attachments.filter(attachment => attachment.processing);
    if (!pending.length) return;
    let cancelled = false;
    let polling = false;
    const controller = new AbortController();
    const timer = window.setInterval(() => {
      if (polling || document.hidden) return;
      polling = true;
      void Promise.all(pending.map(async attachment => {
      try {
        const data = await api(`/api/uploads/${encodeURIComponent(attachment.id)}?meta=true`, { signal: controller.signal });
        if (!cancelled && !data.attachment.processing) setAttachments(current => current.map(item => item.id === attachment.id ? { ...item, processing: false, processingError: data.attachment.processingError } : item));
      } catch { /* Keep waiting; the upload remains safely stored. */ }
    })).finally(() => { polling = false; }); }, 1500);
    return () => { cancelled = true; controller.abort(); window.clearInterval(timer); };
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
    try { const { csrfToken } = await api('/api/auth/csrf'); await fetch('/api/auth/signout', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Auth-Return-Redirect': '1' }, body: new URLSearchParams({ csrfToken, callbackUrl: window.location.origin, json: 'true' }) }); rememberConversation(null); if (session?.user?.email) removeCachedChat(session.user.email); try { sessionStorage.removeItem('viola_ai_chat_cache'); } catch { /* Storage may be unavailable. */ } setSession(null); setHistoryBefore(null); setMessages([]); setConversationId(null); setConversations([]); setModels([]); setClients([]); setClientId(''); setAttachments([]); setMemories([]); setMemory(null); setRevisions([]); setSection('chat'); setPrompt(''); } catch (e) { setError(e instanceof Error ? e.message : 'Sign out failed.'); }
  };
  const openConversation = async (id: string, allowBusy = false) => {
    if (busy && !allowBusy) return false;
    followLatest.current = true; setShowLatest(false);
    const navigationVersion = ++chatNavigationVersion.current;
    try { setError(''); const { conversation, before } = await api(`/api/conversations/${encodeURIComponent(id)}?history=recent`); if (chatNavigationVersion.current !== navigationVersion) return false; setConversationId(id); rememberConversation(id); setHistoryBefore(before); setMessages(conversation.messages); setModelId(conversation.modelId); setClientId(conversation.workspaceClientId ? 'workspace:' + conversation.workspaceClientId : ''); setWorkMode(Boolean(conversation.workspaceClientId) && !clientAccount); setAttachments([]); setSection('chat'); await refreshAlternatives(id); return true; } catch (e) { if (chatNavigationVersion.current === navigationVersion) { setError(e instanceof Error ? e.message : 'Unable to open conversation.'); const status = (e as { status?: number })?.status; if (status === 401 || status === 403 || status === 404) { if (session?.user?.email) removeCachedChat(session.user.email, id); setConversationId(null); setMessages([]); setHistoryBefore(null); setAlternatives([]); rememberConversation(null); } } return false; }
  };
  // Saved elsewhere, for example on the phone: refresh the chat list and add new messages to the open chat.
  const liveWaiting = useRef(false);
  const liveRefresh = useRef<() => Promise<void>>(async () => {});
  const busyRef = useRef(busy); busyRef.current = busy;
  liveRefresh.current = async () => {
    if (!session?.user || !active || busy || document.hidden) { liveWaiting.current = true; return; }
    liveWaiting.current = false;
    if (section === 'memory' && canUseMemory) { await refreshMemory(); return; }
    await refreshConversations();
    if (section !== 'chat' || !conversationId) return;
    const { conversation, before } = await api(`/api/conversations/${encodeURIComponent(conversationId)}?history=recent`);
    if (conversationIdRef.current !== conversationId || busyRef.current) return;
    const server: Message[] = conversation.messages;
    const last = server[server.length - 1]; const shown = messages[messages.length - 1];
    if (!last || last.id === shown?.id || (last.role === shown?.role && last.content === shown?.content)) return;
    const known = server.findIndex(message => message.id === shown?.id);
    if (shown?.id && known >= 0) setMessages(current => [...current, ...server.slice(known + 1)]);
    else { setMessages(server); setHistoryBefore(before); }
  };
  useEffect(() => {
    const run = () => { liveRefresh.current().catch(() => { /* The next change or visit shows it. */ }); };
    const resume = () => { if (liveWaiting.current) run(); };
    const stopLive = onLive(['ai'], run);
    document.addEventListener('visibilitychange', resume);
    resume();
    return () => { stopLive(); document.removeEventListener('visibilitychange', resume); };
  }, [active, busy, session?.user?.email]);
  // The list is asked for again when Work opens, when the page comes back, and when clients, tasks or people change
  // (staff see the clients of their own tasks). A failed load is repeated, so the list never stays empty or old.
  useEffect(() => {
    if (!active || section !== 'chat' || !session?.user) return;
    let cancelled = false;
    let shown: string | null = null;
    let retry: ReturnType<typeof setTimeout>;
    const load = () => {
      clearTimeout(retry);
      if (cancelled || document.hidden) return;
      refreshClients().then(() => { if (!cancelled && shown) { const old = shown; shown = null; setError(current => current === old ? '' : current); } }).catch(e => {
        if (cancelled) return;
        shown = e instanceof Error ? e.message : 'Unable to load clients.';
        setError(shown);
        retry = setTimeout(load, 10000);
      });
    };
    load();
    const stopLive = onLive(['clients', 'tasks', 'people'], load);
    document.addEventListener('visibilitychange', load);
    window.addEventListener('online', load);
    return () => { cancelled = true; clearTimeout(retry); stopLive(); document.removeEventListener('visibilitychange', load); window.removeEventListener('online', load); };
  }, [active, section, workMode, session?.user?.email]);
  const loadOlder = async () => {
    if (busy || !conversationId || !historyBefore) return;
    setBusy(true); setError('');
    try {
      const {conversation, before} = await api(`/api/conversations/${encodeURIComponent(conversationId)}?history=recent&before=${encodeURIComponent(historyBefore)}`);
      const pane = historyPane.current;
      if (pane) scrollAnchor.current = {height:pane.scrollHeight,top:pane.scrollTop};
      setMessages(current => [...conversation.messages, ...current]);
      setHistoryBefore(before);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load earlier messages.'); }
    finally { setBusy(false); }
  };
  const forkChat = async (messageId: string, editedPrompt?: string) => {
    if (!conversationId || busy) return;
    setBusy(true);
    try {
      const result = await api(`/api/conversations/${encodeURIComponent(conversationId)}/fork`, json('POST', {messageId, edit: editedPrompt !== undefined}));
      if (!await openConversation(result.conversationId, true)) { await refreshConversations(); return; }
      setPrompt(editedPrompt ?? '');
      if (editedPrompt !== undefined) setAttachments(result.draftAttachments);
      await refreshConversations();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to fork conversation.'); }
    finally { setBusy(false); }
  };
  const newChat = () => { if (busy) return; followLatest.current = true; setShowLatest(false); chatNavigationVersion.current++; setNewChatSequence(value => value + 1); setSection('chat'); rememberConversation(null); setConversationId(null); setHistoryBefore(null); setMessages([]); setAlternatives([]); setAttachments([]); setClientId(''); setGenerationMode(null); setComposerToolsOpen(false); setError(''); };
  const appliedReset = useRef(0);
  useEffect(() => {
    if (resetVersion === appliedReset.current || busy) return;
    appliedReset.current = resetVersion;
    newChat();
    setPrompt('');
  }, [resetVersion, busy]);

  const upload = async (files: FileList | File[] | null) => {
    if (!files?.length) return;
    if (workMode && !workspaceClient) { setError('Choose a client in Work before uploading.'); return; }
    if (busy) { setError('Wait for the current upload or response before attaching files.'); return; }
    if (!availableModelId) { setError('Select a model before attaching files.'); return; }
    if (attachments.length + files.length > 5) { setError('You can attach up to five files.'); return; }
    setBusy(true); setError('');
    try {
      let id = conversationId;
      if (!id) { const created = await api('/api/conversations', json('POST', { title: 'Attachment workspace', modelId: availableModelId, workspaceClientId: workspaceClient ? String(workspaceClient.id) : undefined })); id = created.conversation.id; setConversationId(id); rememberConversation(id); await refreshConversations(); }
      for (const file of Array.from(files)) { const form = new FormData(); form.append('file', file); form.append('conversationId', id!); const result = await api('/api/uploads', { method: 'POST', body: form }); setAttachments(current => [...current, result.attachment]); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Upload failed.'); } finally { setBusy(false); if (fileInput.current) fileInput.current.value = ''; }
  };
  const handlePaste = (event: React.ClipboardEvent<HTMLFormElement>) => {
    const fromItems = Array.from(event.clipboardData.items).filter(item => item.kind === 'file').map(item => item.getAsFile()).filter((file): file is File => file !== null);
    const files = fromItems.length ? fromItems : Array.from(event.clipboardData.files);
    if (!files.length) return;
    if (!event.clipboardData.getData('text/plain')) event.preventDefault();
    void upload(files);
  };
  const send = async (e: React.FormEvent | null, editMessageId?: string, editedContent?: string) => {
    e?.preventDefault();
    if (workMode && !workspaceClient) { setError('Choose a client in Work before sending.'); return; }
    const explicitMode = editMessageId ? null : generationMode;
    const text = editedContent?.trim() || prompt.trim() || (!explicitMode && attachments.length ? 'Please analyze the attached file(s).' : '');
    const wantsPdf = /(?:\b(?:create|make|generate|export|download|render|save|give me|send me)\b[^.!?]{0,90}\bpdf\b|\bas (?:an? )?(?:a4 )?pdf\b|^(?:a4 )?pdf(?: file)?[.!]?$|(?:بە|بەشێوەی|بصيغة|ملف)\s*(?:A4\s+)?PDF\b)/i.test(text);
    const mode = explicitMode ?? (wantsPdf ? 'pdf' : null);
    if (!text || !availableModelId || busy || attachments.some(a => a.processing || (a.processingError && !a.mimeType.startsWith('image/')))) return;
    // A pending history refresh must never replace an optimistic or streamed turn.
    chatNavigationVersion.current++;
    followLatest.current = true; setShowLatest(false);
    setError(''); setBusy(true); setComposerToolsOpen(false); if (!editMessageId) setPrompt(''); const editIndex = editMessageId ? messages.findIndex(item => item.id === editMessageId) : -1; const base = editIndex >= 0 ? [...messages.slice(0, editIndex), { ...messages[editIndex], content: text }] : [...messages, { role: 'user', content: text, attachments }]; const replyKey = crypto.randomUUID(); setMessages([...base, { renderKey: replyKey, role: 'assistant', content: '', activity: mode === 'image' ? 'image' : 'thinking' }]);
    try {
      requestController.current = new AbortController();
      const response = await aiFetch('/api/chat', { ...json('POST', { workMode, conversationId, message: text, modelId: availableModelId, editMessageId, generateImage: mode === 'image', generateFile: mode === 'pdf' ? mode : undefined, clientId: workspaceClient ? undefined : clientId || undefined, workspaceContext: workspaceClient ? { id: String(workspaceClient.id), name: workspaceClient.name, description: workspaceClient.description, industry: workspaceClient.industry, location: workspaceClient.location, website: workspaceClient.website, social: workspaceClient.social, brief: workspaceClient.brief } : undefined, attachmentIds: editMessageId ? [] : attachments.map(a => a.id) }), signal: requestController.current.signal });
      if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(response.status === 401 ? 'Viola AI could not reconnect. Refresh Workspace and try again.' : data.error || 'Chat request failed.'); }
      if (!response.body) throw new Error('No response stream.');
      const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = ''; let output = ''; let finished = false; let generatedAttachments: ChatAttachment[] = [];
      let activity: ChatActivity | null = mode === 'image' ? 'image' : mode ? 'file' : 'thinking';
      const updateReply = () => setMessages([...base, { renderKey: replyKey, role: 'assistant', content: output, attachments: generatedAttachments, activity }]);
      while (true) {
        const { done, value } = await reader.read(); if (done) break;
        buffer += decoder.decode(value, { stream: true }); const lines = buffer.split('\n'); buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          let event: any; try { event = JSON.parse(line.slice(5).trim()); } catch { continue; }
          if (event.type === 'init' && event.conversationId) { if (event.userMessageId) base[base.length - 1] = { ...base[base.length - 1], id: event.userMessageId }; updateReply(); setConversationId(event.conversationId); rememberConversation(event.conversationId); setAttachments([]); }
          if (event.type === 'client_created' && event.client?.id && event.client?.name) { addClientToContext(event.client); }
          const nextActivity = chatActivity(event);
          if (nextActivity) { activity = nextActivity; updateReply(); }
          if (event.type === 'tool_end') { activity = null; updateReply(); }
          if (event.type === 'image' && event.attachment) { generatedAttachments = [...generatedAttachments, event.attachment]; activity = null; updateReply(); }
          if (event.type === 'content') { output += event.delta; activity = null; updateReply(); }
          if (event.type === 'error') throw new Error(event.error || 'The AI provider returned an error.');
          if (event.type === 'done') { finished = true; setMessages([...base, { renderKey: replyKey, id: event.messageId, role: 'assistant', content: output, attachments: generatedAttachments, durationMs: typeof event.durationMs === 'number' && event.durationMs >= 0 ? event.durationMs : undefined }]); }
        }
      }
      if (!finished) throw new Error('The response was interrupted before completion.');
      if (mode) setGenerationMode(null);
      setAttachments([]);
      await Promise.all([
        refreshConversations().catch(() => setError('Response saved, but recent chats could not refresh.')),
        conversationId ? refreshAlternatives(conversationId).catch(() => setError('Response saved, but alternatives could not refresh.')) : Promise.resolve(),
        refreshClients().catch(() => setError('Response saved, but clients could not refresh.')),
      ]);
    } catch (e) { if (mode) setPrompt(current => current || text); setError(requestController.current?.signal.aborted ? 'Response stopped.' : e instanceof Error ? e.message : 'Unable to send message.'); setMessages(current => current.filter((m, i) => i !== current.length - 1 || m.content || m.attachments?.length).map(m => ({ ...m, activity: null }))); } finally { requestController.current = null; setBusy(false); }
  };
  const [memoryPreview, setMemoryPreview] = useState<{clientId:string; messageId:string; summary:string; approval:string} | null>(null);
  const [memoryPicker, setMemoryPicker] = useState<{ messageId: string; clientId: string } | null>(null);
  const saveResponseToClient = async (messageId: string, reviewed: typeof memoryPreview = null, target = reviewed?.clientId || clientId) => {
    if (!target || savingMemoryId) return;
    setSavingMemoryId(messageId); setError(''); setMemoryNotice('');
    try {
      const result = await api(`/api/clients/${encodeURIComponent(target)}/save-response`, json('POST', reviewed ? {messageId, shareWork: workMode, approval: reviewed.approval} : {messageId, shareWork: workMode, preview: true}));
      if (!reviewed) { setMemoryPicker(null); setMemoryPreview({clientId:target, messageId, summary:result.summary, approval:result.approval}); }
      else { setMemoryPreview(null); setMemoryNotice(`Saved to ${selectableClients.find(c => c.id === target)?.name || 'client'}: ${result.path}`); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save client memory.'); }
    finally { setSavingMemoryId(null); }
  };
  const openMemory = async (path: string) => { try { setError(''); if (memoryClientId && !memoryClientId.startsWith('workspace:')) { const data = await api('/api/clients/' + encodeURIComponent(memoryClientId)); const file = data.client.files.find((item: Memory) => item.path === path); if (!file) throw new Error('Memory not found.'); setMemory(file); setSavedMemory(file.content || ''); setRevisions(file.revisions || []); } else { const [data, history] = await Promise.all([api(`/api/memory?path=${encodeURIComponent(path)}`), api(`/api/memory?path=${encodeURIComponent(path)}&revisions=true`)]); setMemory(data.file); setSavedMemory(data.file.content || ''); setRevisions(history.revisions || []); } } catch (e) { setError(e instanceof Error ? e.message : 'Unable to open memory.'); } };
  useEffect(() => { const id = new URLSearchParams(window.location.search).get('conversation'); if (id && session?.user) { setSection('chat'); void openConversation(id); } }, [session?.user?.email]);
  const [renameTarget,setRenameTarget] = useState<{id:string;title:string}|null>(null);
  const [renamingBusy,setRenamingBusy] = useState(false);
  const renameConversation = (id:string,title:string) => {setError('');setRenameTarget({id,title});};
  const submitRename = async (event:React.FormEvent) => {event.preventDefault();if(!renameTarget?.title.trim()||renamingBusy)return;setRenamingBusy(true);try{await api(`/api/conversations/${encodeURIComponent(renameTarget.id)}`,json('PATCH',{title:renameTarget.title.trim()}));await refreshConversations();setRenameTarget(null);}catch(e){setError((e as Error).message);}finally{setRenamingBusy(false);}};
  const [deleteConversationTarget, setDeleteConversationTarget] = useState<string | null>(null);
  const deleteConversation = (id: string) => setDeleteConversationTarget(id);
  const confirmConversationDelete = async () => { if (!deleteConversationTarget) throw new Error('Select a conversation to delete.'); const id = deleteConversationTarget; await api(`/api/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' }); if (session?.user?.email) removeCachedChat(session.user.email, id); if (conversationId === id) newChat(); try { await refreshConversations(); } catch { setConversations(current => current.filter(conversation => conversation.id !== id)); } };
  const createMemory = () => { if (memory && (memory.content || '') !== savedMemory && !window.confirm('Discard unsaved memory changes?')) return; const path = window.prompt('Memory file name (for example notes.md):'); if (path?.trim()) { const prefix = memoryClientId.startsWith('workspace:') ? '/clients/' + memoryClientId.slice(10) + '/' : '/'; let name = path.trim().replace(/^[/]+/, ''); if (!name.endsWith('.md')) name += '.md'; if (memoryClientId.startsWith('workspace:') && (name.includes('/') || name.includes('..') || !/^[a-zA-Z0-9_.-]+$/.test(name))) { setError('Use a simple file name for client memory.'); return; } setRevisions([]); setMemory({ path: prefix + name, version: 'new', content: '' }); setSavedMemory(''); } };
  const deleteMemory = async () => { if ((memoryClientId && !memoryClientId.startsWith('workspace:')) || !memory || memory.version === 'new' || !await confirmDelete(`Delete ${memory.path}?`)) return; try { await api(`/api/memory?path=${encodeURIComponent(memory.path)}&if_version=${encodeURIComponent(memory.version)}`, { method: 'DELETE' }); setMemory(null); await refreshMemory(); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to delete memory.'); } };
  const restoreMemory = async (revisionId: string) => { if ((memoryClientId && !memoryClientId.startsWith('workspace:')) || !memory || !window.confirm('Restore this memory revision?')) return; try { setBusy(true); await api('/api/memory', json('POST', { action: 'restore_revision', path: memory.path, revisionId })); await refreshMemory(); await openMemory(memory.path); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to restore revision.'); } finally { setBusy(false); } };
  const saveMemory = async () => { if (!memory) return; try { setBusy(true); setError(''); await api(memoryClientId && !memoryClientId.startsWith('workspace:') ? '/api/clients/' + encodeURIComponent(memoryClientId) : '/api/memory', json(memoryClientId && !memoryClientId.startsWith('workspace:') ? 'PUT' : 'POST', { path: memory.path, content: memory.content, if_version: memory.version })); await refreshMemory(); await openMemory(memory.path); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save memory.'); } finally { setBusy(false); } };

  if (session === undefined) return <div className="flex flex-1 items-center justify-center text-zinc-400"><LoaderCircle className="animate-spin" /> <span className="ml-2" data-ui-copy="copy-700ea74bf01c">Connecting to Viola AI...</span></div>;
  if (!session?.user) return <div className="flex flex-1 items-center justify-center p-8"><div className="max-w-md space-y-4 rounded-3xl border border-white/10 p-8"><h1 className="text-xl font-bold" data-ui-copy="copy-74d64e3db154">Viola AI access</h1><p role="status" className="text-sm text-zinc-400">{error || <span data-ui-copy="copy-01ad12b437f8">{"Connecting your Workspace account…"}</span>}</p><button className={control} onClick={() => refreshSession().catch(e => setError(e.message))} data-ui-copy="copy-78e589c5a1a2">Retry connection</button></div></div>;

  const memoryEditor = <><header className="border-b border-white/10 px-7 py-4"><div className="flex items-center justify-between"><div><h2 className="font-bold" data-ui-copy="copy-b9060b9279ee">Memory</h2><p className="text-xs text-zinc-500" data-ui-copy="copy-92572b6c1a8a">Personal and client notes for your AI context</p></div><div className="flex items-center gap-3"><label className="sr-only" htmlFor="ai-memory-client">Memory owner</label><select id="ai-memory-client" value={memoryClientId} onChange={e => { if (memory && (memory.content || '') !== savedMemory && !window.confirm('Discard unsaved memory changes?')) return; setMemoryClientId(e.target.value); }} className="rounded-xl border border-white/10 bg-[#1c1c20] px-3 py-2 text-sm text-white"><option value="">My memory</option><optgroup label="Workspace clients">{workspaceClients.map(client => <option key={client.id} value={'workspace:' + client.id}>{client.name}</option>)}</optgroup><optgroup label="AI clients">{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</optgroup></select><button onClick={createMemory} className="rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/15" data-ui-copy="copy-162bd94fd9ea">New memory</button></div></div></header>{error && <p role="alert" className="px-6 pt-3 text-sm text-rose-400">{error}</p>}<div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5 sm:flex-row"><div className="w-full shrink-0 space-y-1 sm:w-60">{memories.map(m => <button key={m.path} onClick={() => { if (memory && (memory.content || '') !== savedMemory && !window.confirm('Discard unsaved memory changes?')) return; openMemory(m.path); }} className={`w-full truncate rounded-xl px-3 py-2 text-left text-sm ${memory?.path === m.path ? 'bg-white/10' : 'text-zinc-400 hover:bg-white/5'}`}>{m.path}</button>)}</div><div className="ai-memory-editor flex min-h-[300px] flex-1 flex-col rounded-2xl border border-white/10 bg-[var(--ui-color-2c9cc2e2a2,#181818)] p-4">{memory ? <><div className="mb-3 flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold">{memory.path}</span><div className="flex gap-2"><button onClick={deleteMemory} disabled={Boolean(memoryClientId && !memoryClientId.startsWith('workspace:')) || memory.version === 'new'} title={memoryClientId && !memoryClientId.startsWith('workspace:') ? 'Client memory deletion is unavailable' : 'Delete memory'} aria-label="Delete memory" className="rounded-lg p-2 text-zinc-400 hover:text-rose-400 disabled:opacity-30" data-ui-aria-label="copy-693e214e4254"><Trash2 size={16}/></button><button onClick={saveMemory} disabled={busy} className="rounded-lg bg-[var(--workspace-primary,#f4e8be)] px-3 py-2 text-xs font-bold text-zinc-950 disabled:opacity-50" data-ui-copy="copy-b9f5dcfbd9d3">Save changes</button></div></div>{(!memoryClientId || memoryClientId.startsWith('workspace:')) && revisions.length > 0 && <div className="mb-3 flex flex-wrap gap-2"><span className="py-1 text-xs text-zinc-500" data-ui-copy="copy-d96e7d609b88">Revisions:</span>{revisions.map(r => <button key={r.id} type="button" onClick={() => restoreMemory(r.id)} className="rounded-lg border border-white/10 px-2 py-1 text-xs text-zinc-300 hover:bg-white/5" title={new Date(r.createdAt).toLocaleString()}>{r.version}</button>)}</div>}<textarea aria-label="Memory content" className="min-h-[300px] flex-1 resize-none rounded-xl bg-black/20 p-3 font-mono text-sm text-zinc-200 outline-none" value={memory.content || ''} onChange={e => setMemory({ ...memory, content: e.target.value })} data-ui-aria-label="copy-1c3f9bb2f71d"/></> : <div className="m-auto text-center"><Brain size={26} className="mx-auto mb-3 text-zinc-600"/><p className="text-sm font-medium text-zinc-300">Select a memory</p><p className="mt-1 text-xs text-zinc-500">Choose a note or create a new one.</p></div>}</div></div></>;
  if (session.user.status && session.user.status !== 'APPROVED') return <div className="flex flex-1 items-center justify-center p-6 pb-28 text-center"><div className="max-w-md space-y-4"><h1 className="text-xl font-bold">{session.user.status === 'PENDING' ? <span data-ui-copy="copy-cbc64533a746">{"Account awaiting approval"}</span> : <span data-ui-copy="copy-f01d6d339925">{"Account unavailable"}</span>}</h1><p className="text-sm text-zinc-400">{session.user.status === 'PENDING' ? <span data-ui-copy="copy-8fa0c1e6fc68">{"An administrator needs to approve your account before you can use Viola AI."}</span> : <span data-ui-copy="copy-2d9a70cd3b6a">{"Contact your administrator for access."}</span>}</p></div></div>;

  return <MotionConfig reducedMotion="user"><SatisfyingDeleteModal isOpen={deleteConversationTarget !== null} title="Delete conversation?" description="This conversation will be permanently deleted." onClose={() => setDeleteConversationTarget(null)} onConfirmDelete={confirmConversationDelete} /><div className="relative flex min-h-0 flex-1 overflow-hidden bg-[var(--ui-color-16b4b4d046,#0e0e0e)] text-zinc-100 ai-studio-shell" data-ai-section={section}>
    {!clientAccount && section === 'chat' && <div className="ai-work-tabs" role="tablist" aria-label="Conversation mode">{[false,true].map(work => <button key={String(work)} role="tab" aria-selected={workMode === work} disabled={busy} onClick={() => { if (workMode !== work) { modeDrafts.current[String(workMode)] = {id:conversationId,prompt,clientId,attachments}; const saved = modeDrafts.current[String(work)]; newChat(); setWorkMode(work); setPrompt(saved?.prompt || ''); setClientId(saved?.clientId || ''); setAttachments(saved?.attachments || []); if (saved?.id) void openConversation(saved.id); } }}>{work ? 'Work' : 'Chat'}</button>)}</div>}
    {workMode && !clientAccount && section === 'chat' && <div className="ai-work-client"><span>Client knowledge</span><MetaAdsSelect label="Work client" value={clientId} disabled={busy || Boolean(conversationId)} searchable options={[{value:'',label:'Choose a client'}, ...selectableClients.map(client => ({value:client.id,label:client.name,image:client.logo}))]} onChange={setClientId}/><small>Reviewed notes · shared only with authorized staff</small></div>}
    <nav ref={dock} className="ai-conversation-dock" aria-label="AI tools" data-open={dockOpen}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDockOpen(false); }}>
      <GlassButton ref={dockToggle} size="icon" className="ai-dock-toggle" aria-label="AI tools menu"
        aria-expanded={dockOpen} aria-controls="ai-dock-actions" onClick={() => { setComposerToolsOpen(false); setDockOpen(open => !open); }}>
        <span className="ai-dock-menu-icon" aria-hidden="true"><Menu size={19}/></span>
        <span className="ai-dock-close-icon" aria-hidden="true"><X size={19}/></span>
      </GlassButton>
      <div className="ai-dock-reveal" id="ai-dock-actions" inert={!dockOpen}>
        <div className="ai-dock-clip"><div className="ai-dock-actions">
          <GlassButton size="icon" aria-label="New conversation" title="New conversation" onClick={() => { newChat(); setDockOpen(false); dockToggle.current?.focus(); }}><Plus size={19}/></GlassButton>
          {([{ id: 'recent', label: 'Recent conversations', icon: History }, ...(canUseMemory ? [{ id: 'memory', label: 'Memory', icon: Brain }] : []), ...(canUseDeveloper ? [{ id: 'developer', label: 'Developer access', icon: Code2 }] : []), ...(session.user.role === 'SUPER_ADMIN' ? [{ id: 'admin', label: 'AI administration', icon: ShieldCheck }] : [])] as const).map(({ id, label, icon: Icon }) =>
            <GlassButton key={id} size="icon" aria-label={label} title={label} aria-pressed={section === id} onClick={() => { setSection(id as typeof section); setDockOpen(false); dockToggle.current?.focus(); }}><Icon size={19}/></GlassButton>)}
        </div></div>
      </div>
    </nav>
    <AnimatePresence mode="wait" initial={false}><motion.div key={section} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12, transition: { duration: .09 } }} transition={{ duration: .32, ease: calendarEase }} className="ai-section-content flex min-w-0 min-h-0 flex-1 flex-col">
      {section === 'developer' && canUseDeveloper && session.user.role !== 'SUPER_ADMIN' && <p className="px-5 py-3 text-sm text-zinc-400">Admin settings require administrator access.</p>}
      <AnimatePresence>{memoryPicker && <ChatDialog title="Save to client memory" onClose={() => { if (!savingMemoryId) setMemoryPicker(null); }}>
        <form className="grid gap-4" onSubmit={event => { event.preventDefault(); void saveResponseToClient(memoryPicker.messageId, null, memoryPicker.clientId); }}>
          <label className="grid gap-2">Client<select className="rounded-xl border border-white/15 bg-zinc-900 p-3" required value={memoryPicker.clientId} onChange={event => setMemoryPicker({ ...memoryPicker, clientId:event.target.value })}>
            <option value="">{selectableClients.length ? 'Choose a client' : 'No clients available'}</option>
            {selectableClients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}
          </select></label>
          {error && <p role="alert" className="text-rose-300">{error}</p>}
          <button className="self-start rounded-xl bg-amber-100 p-3 text-black disabled:opacity-50" type="submit" disabled={!memoryPicker.clientId || Boolean(savingMemoryId)}>{savingMemoryId ? 'Preparing…' : 'Review notes'}</button>
        </form>
      </ChatDialog>}</AnimatePresence>
      <AnimatePresence>{memoryPreview && <ChatDialog title="Review client memory" onClose={() => { if (!savingMemoryId) setMemoryPreview(null); }}>
        <p className="mb-3 text-sm text-zinc-400">Save these notes to {selectableClients.find(c => c.id === memoryPreview.clientId)?.name || 'client memory'}?</p>
        <div className="max-h-[45dvh] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-black/30 p-4 text-sm">{memoryPreview.summary}</div>
        {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" disabled={Boolean(savingMemoryId)} onClick={() => setMemoryPreview(null)}>Cancel</button>
          <button type="button" className="bg-amber-100 text-black" disabled={Boolean(savingMemoryId)} onClick={() => void saveResponseToClient(memoryPreview.messageId, memoryPreview)}>{savingMemoryId ? 'Saving…' : 'Save notes'}</button>
        </div>
      </ChatDialog>}</AnimatePresence>
      <AnimatePresence>{renameTarget && <ChatDialog title='Rename conversation' onClose={()=>{if(!renamingBusy)setRenameTarget(null);}}><form onSubmit={submitRename}><label className='block text-sm'>Conversation title<input autoFocus required maxLength={200} value={renameTarget.title} onChange={e=>setRenameTarget({...renameTarget,title:e.target.value})} className='mt-2 w-full rounded-xl border border-white/20 bg-black/30 p-3'/></label>{error&&<p role='alert' className='mt-3 text-rose-300'>{error}</p>}<div className='mt-5 flex justify-end gap-2'><button disabled={renamingBusy} type='button' onClick={()=>setRenameTarget(null)}>Cancel</button><button disabled={renamingBusy||!renameTarget.title.trim()} className='bg-amber-100 text-black'>{renamingBusy?'Saving…':'Save name'}</button></div></form></ChatDialog>}</AnimatePresence>
      {((section === 'memory' && !canUseMemory) || (section === 'developer' && !canUseDeveloper)) ? <p role="status" className="m-auto p-6 text-center">This feature is restricted. Ask your admin for access.</p> : section === 'developer' ? <DeveloperAccess isAdmin={session.user.role === 'SUPER_ADMIN'} /> : section === 'admin' ? (session.user.role === 'SUPER_ADMIN' ? <Administration memoryEditor={memoryEditor} /> : null) : section === 'recent' ? <section className="min-h-0 flex-1 overflow-y-auto"><div><header data-recent-arrival className="mb-6 border-b border-white/10 pb-5"><h1 className="text-xl font-semibold tracking-tight text-white" data-ui-copy="copy-7a9ee3f305fb">Recent conversations</h1><p className="mt-1 text-sm text-zinc-500">Pick up where you left off.</p></header>{error && <p role="alert" className="mb-4 text-sm text-rose-400">{error}</p>}{conversations.length ? <div className="divide-y divide-white/[0.07]">{conversations.map(c => <div key={c.id} data-recent-arrival className="flex items-center gap-3 py-2"><button type="button" onClick={() => void openConversation(c.id)} className="min-w-0 flex-1 rounded-xl px-4 py-3 text-left transition hover:bg-white/[0.05]"><span className="block truncate text-sm font-medium text-zinc-200">{c.title || 'Untitled conversation'}</span><span className="mt-1 block text-xs text-zinc-500">Open conversation</span></button><button type='button' aria-label={'Rename conversation '+c.title} onClick={()=>void renameConversation(c.id,c.title)} className='rounded-full p-3 text-zinc-400 hover:bg-white/10'><Pencil size={17}/></button><button type="button" aria-label={`Delete conversation ${c.title}`} title="Delete conversation" onClick={() => void deleteConversation(c.id)} className="rounded-full p-3 text-zinc-500 transition hover:bg-rose-500/10 hover:text-rose-300"><Trash2 size={17}/></button></div>)}</div> : <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] px-5 py-12 text-center"><History size={24} className="mx-auto mb-3 text-zinc-600"/><p className="text-sm text-zinc-300">No conversations yet</p><p className="mt-1 text-xs text-zinc-500">New chats will appear here.</p></div>}</div></section> : section === 'chat' ? <>
      <div className="relative flex min-h-0 flex-1 flex-col lg:flex-row-reverse" data-pdf-preview-open={Boolean(pdfPreview)}>
      {pdfPreview && <Suspense fallback={<aside className="ai-pdf-preview" aria-label="PDF preview"><p role="status">Preparing PDF…</p></aside>}><PdfPreview key={pdfPreview.url} file={pdfPreview} onClose={() => setPdfPreview(null)} /></Suspense>}
      <div className={`ai-chat-content relative min-h-0 flex-1 ${messages.length ? 'flex flex-col' : 'flex flex-col justify-center overflow-y-auto'}`}>
      <div ref={historyPane} onScroll={event => { const pane = event.currentTarget; followLatest.current = pane.scrollHeight - pane.scrollTop - pane.clientHeight < 80; setShowLatest(!followLatest.current); }} className={messages.length ? 'ai-chat-history min-h-0 flex-1 overflow-y-auto [overflow-anchor:none] px-4 py-6 sm:px-8' : 'px-4 sm:px-8'}><div className="mx-auto max-w-3xl space-y-3">{conversationId && alternatives.length > 0 && <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-2 text-xs"><span className="text-zinc-400">Alternatives</span>{alternatives.map((item, index) => <button key={item.id} type="button" disabled={busy} title={`${item.label} · ${new Date(item.createdAt).toLocaleString()}`} onClick={async () => { if (busy) return; setBusy(true); try { await api(`/api/conversations/${encodeURIComponent(conversationId)}/alternatives`, json('POST', { snapshotId: item.id })); const { conversation, before } = await api(`/api/conversations/${encodeURIComponent(conversationId)}?history=recent`); setMessages(conversation.messages); setHistoryBefore(before); await refreshAlternatives(conversationId); } catch (error) { setError(error instanceof Error ? error.message : 'Could not restore alternative.'); } finally { setBusy(false); } }} className="rounded-lg border border-white/10 px-2 py-1 text-zinc-200 hover:bg-white/10 disabled:opacity-50">{index + 1}</button>)}</div>}{historyBefore && <button type="button" disabled={busy} onClick={() => void loadOlder()} className="mx-auto block rounded-xl border border-white/15 px-4 py-2 text-sm">Load earlier messages</button>}{!messages.length && <div key={newChatSequence} className="ai-welcome-enter ai-reference-welcome text-center">{active && <WelcomeBot />}<TypewriterText /></div>}{messages.map((m, i) => <ChatMessage key={m.renderKey || m.id || i} role={m.role} content={m.content} attachments={m.attachments} activity={m.activity} durationMs={m.durationMs} onEdit={m.id && m.role === 'user' && !busy && conversationId ? async text => { await send(null, m.id, text); } : undefined} onFork={m.id && !busy ? () => void forkChat(m.id!) : undefined} onPreview={setPdfPreview} onSaveMemory={workMode && !clientAccount && m.id && m.role === 'assistant' && !m.activity ? () => {
          setError('');
          setMemoryPicker({ messageId: m.id!, clientId });
        } : undefined} canSaveMemory={workMode && !clientAccount} savingMemory={savingMemoryId === m.id} />)}{conversationId && <ChatFiles onPreview={setPdfPreview} conversationId={conversationId} busy={busy} linkedContent={messages.map(m => m.content).join("\n")} />}<div ref={scrollEnd}/></div></div>
      <button type="button" className="ai-jump-latest" hidden={!showLatest} aria-label="Scroll to latest message" onClick={() => { followLatest.current = true; setShowLatest(false); historyPane.current?.scrollTo({ top: historyPane.current.scrollHeight, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); }}><ArrowDown size={20}/></button><form ref={composer} onSubmit={send} onPaste={handlePaste} onDragOver={event => {
        if (!event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = busy ? 'none' : 'copy';
      }} onDrop={event => {
        if (!event.dataTransfer.files.length) return;
        event.preventDefault();
        void upload(Array.from(event.dataTransfer.files));
      }} className={`ai-studio-composer mx-auto w-full max-w-3xl px-4 pb-4 sm:px-8 ${messages.length ? 'ai-chat-floating' : 'ai-welcome-enter ai-reference-composer pt-4'}`}>{error && <p role="alert" className="mb-2 text-sm text-rose-400">{error}</p>}{memoryNotice && <p role="status" className="mb-2 text-sm text-emerald-300">{memoryNotice}</p>}<div className={`ai-composer-box glass-surface composer-glass px-2 py-2 transition-colors ${attachments.length ? 'rounded-2xl' : 'rounded-[28px] sm:rounded-full'}`}>
        <div className="ai-composer-attachments flex gap-2 empty:hidden"><AnimatePresence initial={false}>{attachments.map(attachment => <AttachmentPreview key={attachment.id} attachment={attachment} onRemove={async () => { try { await api(`/api/uploads/${attachment.id}`, { method: 'DELETE' }); setAttachments(current => current.filter(item => item.id !== attachment.id)); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to remove attachment.'); } }}/>)}</AnimatePresence></div>
        <div id="viola-chat-tools" hidden={!composerToolsOpen} className="mb-2 pb-2" onKeyDown={event => {
          if (event.key === 'Escape') setComposerToolsOpen(false);
        }}>
          <div className="ai-composer-tool-options">
            <GlassButton size="sm" className="ai-composer-tool-option" contentClassName="ai-composer-tool-label" onClick={() => { setComposerToolsOpen(false); fileInput.current?.click(); }}><Paperclip size={16} aria-hidden="true" /> <span>Uploaded</span></GlassButton>
            {generationOptions.map(({ mode, label, icon: Icon }) => <GlassButton key={mode} size="sm" className="ai-composer-tool-option" contentClassName="ai-composer-tool-label" onClick={() => {
              setGenerationMode(mode);
              setComposerToolsOpen(false);
              promptInput.current?.focus();
            }}><Icon size={16} aria-hidden="true" /> <span>{label}</span></GlassButton>)}
          </div>
        </div>
        {generationMode && <GlassButton size="sm" onClick={() => setGenerationMode(null)} disabled={busy} aria-label="Clear generation mode" className="ai-generation-mode" contentClassName="ai-composer-tool-label">
          {generationOptions.find(option => option.mode === generationMode)?.label}<X size={12} aria-hidden="true" />
        </GlassButton>}
        <div className="ai-composer-controls" data-multiline={prompt.includes("\n") || prompt.length > 80}><input ref={fileInput} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,.docx,.xlsx,.txt,.md,.markdown,.csv,.tsv,.json,.jsonl,.yaml,.yml,.xml,.html,.css,.js,.jsx,.ts,.tsx,.py,.sql,.log,.svg,.ini,.toml,.rtf,.srt,.vtt,.sh,.php,.rb,.go,.java,.rs,.c,.cpp,.h" className="hidden" onChange={e => upload(e.target.files)}/><GlassButton size="icon" aria-label="Chat tools" aria-expanded={composerToolsOpen} aria-controls="viola-chat-tools" onClick={() => setComposerToolsOpen(open => !open)} disabled={busy} className="ai-composer-tools"><Plus size={20}/></GlassButton><textarea ref={promptInput} onKeyDown={event => {
          if (!shouldSendOnEnter(event)) return;
          event.preventDefault();
          event.currentTarget.form?.requestSubmit();
        }} aria-label="Message Viola AI" dir="auto" value={prompt} onChange={e => { setPrompt(e.target.value); }} enterKeyHint="send" placeholder="Ask Viola AI…" rows={1} className="max-h-32 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 text-base leading-5 text-white sm:text-sm outline-none placeholder:text-zinc-500" data-ui-placeholder="copy-a14ee1df17cd" data-ui-aria-label="copy-c5ced72399b6"/>{busy && requestController.current ? <GlassButton key="stop-response" size="icon" onClick={event => { event.preventDefault(); event.stopPropagation(); requestController.current?.abort(); }} aria-label="Stop response" title="Stop response" className="ai-stop-response"><Square size={16} fill="currentColor"/></GlassButton> : <GlassButton key="send-message" size="icon" type="submit" aria-label="Send message" disabled={busy || (!prompt.trim() && (Boolean(generationMode) || !attachments.length)) || !availableModelId || attachments.some(a => a.processing || (a.processingError && !a.mimeType.startsWith('image/')))} className="ai-composer-send" data-ui-aria-label="copy-8c18e45a46df"><ArrowUp size={19}/></GlassButton>}</div></div></form></div></div></> : memoryEditor}
    </motion.div></AnimatePresence>
  </div></MotionConfig>;
}
