'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { ModelSelector, ModelOption } from './ModelSelector';
import { MessageItem, MessageProps, ToolCallRecord } from './MessageItem';
import { PixelLoader } from '@/components/ui/PixelLoader';
import { ThinkingTrace } from '@/components/ui/ThinkingTrace';
import {
  Send,
  Square,
  Terminal,
  ArrowRight,
  Paperclip,
  X,
  Image as ImageIcon,
} from 'lucide-react';

interface ChatAreaProps {
  initialMessages?: MessageProps[];
  conversationId?: string;
  initialModelId?: string;
  models: ModelOption[];
  onConversationCreated?: (newId: string) => void;
  clients?: { id: string; name: string; slug: string }[];
}

type PendingAttachment = { id: string; originalName: string; mimeType: string; sizeBytes: number; extractedText?: string | null; processing?: boolean };

const STARTER_PROMPTS = [
  {
    tag: 'SYSTEM_MEMORY',
    title: 'Adaptive Memory Test',
    subtitle: 'Save tone & formatting preferences to persistent memory',
    prompt: 'Please record in my preferences that I prefer direct, structured answers with markdown tables and bullet points.',
  },
  {
    tag: 'CODE_ENGINE',
    title: 'Architectural Analysis',
    subtitle: 'Review & optimize distributed systems architecture',
    prompt: 'Analyze our Viola AI memory file versioning system with optimistic concurrency control.',
  },
  {
    tag: 'PROJECT_TRACKER',
    title: 'Project Intelligence',
    subtitle: 'Register project specs and roadmap milestones',
    prompt: 'Create a new memory topic /areas/viola-launch.md tracking our launch checklist and deployment tasks.',
  },
];

export function ChatArea({
  initialMessages = [],
  conversationId: initialConvId,
  initialModelId,
  models = [],
  onConversationCreated,
  clients = [],
}: ChatAreaProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [messages, setMessages] = useState<MessageProps[]>(initialMessages);
  const [input, setInput] = useState('');
  
  // Consistent SSR / Client initial state (prevents React Hydration Mismatch)
  const [selectedModelId, setSelectedModelId] = useState<string>(
    initialModelId || models[0]?.modelId || ''
  );
  
  const [isStreaming, setIsStreaming] = useState(false);
  const [conversationId, setConversationId] = useState<string | undefined>(initialConvId);
  const [activeTools, setActiveTools] = useState<ToolCallRecord[]>([]);
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [inputFocused, setInputFocused] = useState(false);
  const [generateImage, setGenerateImage] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mentionOverlayRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const prevConvIdRef = useRef<string | undefined>(initialConvId);
  const prevPathRef = useRef(pathname);

  // Sync state ONLY when conversationId actually switches (prevents infinite render loop)
  useEffect(() => {
    if (prevConvIdRef.current !== initialConvId) {
      prevConvIdRef.current = initialConvId;
      setConversationId(initialConvId);
      setMessages(initialMessages);
      if (initialModelId) {
        setSelectedModelId(initialModelId);
      }
    }
  }, [initialConvId, initialMessages, initialModelId]);

  useEffect(() => {
    if (pathname === '/chat' && prevPathRef.current !== '/chat') {
      setConversationId(undefined);
      setMessages([]);
      setAttachments([]);
      setActiveTools([]);
    }
    prevPathRef.current = pathname;
  }, [pathname]);

  // Load saved model from localStorage strictly on client AFTER initial hydration
  useEffect(() => {
    if (!initialModelId && typeof window !== 'undefined' && models.length > 0) {
      const saved = localStorage.getItem('viola_selected_model');
      if (saved && models.some((m) => m.modelId === saved)) {
        setSelectedModelId(saved);
      } else if (!models.some((m) => m.modelId === selectedModelId)) {
        setSelectedModelId(models[0].modelId);
      }
    }
  }, [models, initialModelId]);

  const handleSelectModel = (modelId: string) => {
    setSelectedModelId(modelId);
    if (typeof window !== 'undefined') {
      localStorage.setItem('viola_selected_model', modelId);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages.length, isStreaming, activeTools.length]);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const handleTextareaInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setInput(value);
    const mention = value.match(/(?:^|\s)@([a-z0-9-]*)$/i);
    setMentionQuery(mention ? mention[1].toLowerCase() : null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 220)}px`;
    }
  };

  const syncMentionScroll = () => {
    if (textareaRef.current && mentionOverlayRef.current) {
      mentionOverlayRef.current.scrollTop = textareaRef.current.scrollTop;
      mentionOverlayRef.current.scrollLeft = textareaRef.current.scrollLeft;
    }
  };

  const selectMention = (client: { id: string; slug: string }) => {
    const next = input.replace(/(?:^|\s)@[a-z0-9-]*$/i, (match) => `${match.slice(0, -match.trimStart().length)}@${client.slug} `);
    setInput(next);
    setSelectedClientId(client.id);
    setMentionQuery(null);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const mentionMatches = mentionQuery === null ? [] : clients.filter((client) => client.slug.includes(mentionQuery) || client.name.toLowerCase().includes(mentionQuery)).slice(0, 6);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionMatches.length && (e.key === 'Tab' || e.key === 'Enter')) {
      e.preventDefault();
      selectMention(mentionMatches[0]);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleFiles = async (files: FileList | File[] | null) => {
    if (!files?.length || uploading || isStreaming) return;
    setUploading(true);
    try {
      let targetConversationId = conversationId;
      if (!targetConversationId) {
        const response = await fetch('/api/conversations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Attachment workspace', modelId: selectedModelId }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to create attachment workspace.');
        targetConversationId = data.conversation.id;
        setConversationId(targetConversationId);
        window.history.pushState(null, '', `/chat/${targetConversationId}`);
      }
      for (const file of Array.from(files).slice(0, 5 - attachments.length)) {
        const form = new FormData(); form.append('file', file); form.append('conversationId', targetConversationId!);
        const response = await fetch('/api/uploads', { method: 'POST', body: form });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || `Upload failed for ${file.name}.`);
        const uploaded = data.attachment as PendingAttachment;
        setAttachments((current) => [...current, uploaded]);
        void (async () => {
          for (let attempt = 0; attempt < 60; attempt++) {
            await new Promise((resolve) => setTimeout(resolve, 1000));
            const metaResponse = await fetch(`/api/uploads/${uploaded.id}?meta=true`);
            if (!metaResponse.ok) return;
            const latest = (await metaResponse.json()).attachment as PendingAttachment;
            setAttachments((current) => current.map((item) => item.id === latest.id ? latest : item));
            if (!latest.processing) return;
          }
        })();
      }
    } catch (error) { setMessages((current) => [...current, { role: 'assistant', content: `⚠️ Upload error: ${error instanceof Error ? error.message : 'Upload failed.'}`, createdAt: new Date().toISOString() }]); }
    finally { setUploading(false); if (fileInputRef.current) fileInputRef.current.value = ''; }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const images = Array.from(event.clipboardData.items).map((item) => item.kind === 'file' ? item.getAsFile() : null).filter((file): file is File => Boolean(file?.type.startsWith('image/')));
    if (!images.length) return;
    event.preventDefault();
    void handleFiles(images);
  };

  const handleSend = async (customPrompt?: string) => {
    const requestedText = customPrompt || input.trim();
    if ((!requestedText && !attachments.length) || isStreaming || uploading) return;
    const textToSend = requestedText || 'Please analyze the attached file(s).';

    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    const userMessage: MessageProps = {
      role: 'user',
      content: textToSend,
      createdAt: new Date().toISOString(),
      attachments: attachments.map((attachment) => ({ ...attachment })),
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setIsStreaming(true);
    setActiveTools([]);

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    let assistantText = '';
    let currentToolCalls: ToolCallRecord[] = [];

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId,
           message: textToSend,
          modelId: selectedModelId,
          attachmentIds: attachments.map((attachment) => attachment.id),
          generateImage,
          clientId: selectedClientId || undefined,
        }),
        signal: abortController.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Server error (${response.status})`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No readable stream');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const jsonStr = trimmed.replace(/^data:\s*/, '');

          try {
            const data = JSON.parse(jsonStr);

            if (data.type === 'init') {
              if (data.conversationId) {
                setConversationId(data.conversationId);
                // Update URL to the new conversation without reloading page
                if (typeof window !== 'undefined' && window.location.pathname !== `/chat/${data.conversationId}`) {
                  window.history.pushState(null, '', `/chat/${data.conversationId}`);
                }
                onConversationCreated?.(data.conversationId);
                router.refresh(); // Update sidebar list with the new conversation
              }
            } else if (data.type === 'content') {
              assistantText += data.delta;
              setMessages([
                ...newMessages,
                {
                  role: 'assistant',
                  content: assistantText,
                  toolCalls: currentToolCalls.length > 0 ? currentToolCalls : undefined,
                  modelId: selectedModelId,
                  createdAt: new Date().toISOString(),
                },
              ]);
            } else if (data.type === 'tool_start') {
              currentToolCalls = [
                ...currentToolCalls,
                { name: data.name, arguments: data.arguments, result: null },
              ];
              setActiveTools([...currentToolCalls]);
            } else if (data.type === 'tool_end') {
              currentToolCalls = currentToolCalls.map((t) =>
                t.name === data.name && !t.result ? { ...t, result: data.result } : t
              );
              setActiveTools([...currentToolCalls]);
              setMessages([
                ...newMessages,
                {
                  role: 'assistant',
                  content: assistantText,
                  toolCalls: currentToolCalls,
                  modelId: selectedModelId,
                  createdAt: new Date().toISOString(),
                },
              ]);
            } else if (data.type === 'done') {
              if (data.tokens) {
                setMessages([
                  ...newMessages,
                  {
                    id: data.messageId,
                    role: 'assistant',
                    content: assistantText,
                    toolCalls: currentToolCalls.length > 0 ? currentToolCalls : undefined,
                    tokens: data.tokens,
                    modelId: selectedModelId,
                    createdAt: new Date().toISOString(),
                  },
                ]);
              }
            } else if (data.type === 'image') {
              setMessages([...newMessages, { id: data.messageId, role: 'assistant', content: textToSend, attachments: [data.attachment], modelId: selectedModelId, createdAt: new Date().toISOString() }]);
            } else if (data.type === 'error') {
              assistantText += `\n\n⚠️ **Error**: ${data.error}`;
              setMessages([
                ...newMessages,
                {
                  role: 'assistant',
                  content: assistantText,
                  toolCalls: currentToolCalls,
                  modelId: selectedModelId,
                  createdAt: new Date().toISOString(),
                },
              ]);
            }
          } catch {
            // Partial buffer ignore
          }
        }
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        setMessages([
          ...newMessages,
          {
            role: 'assistant',
            content: `⚠️ Error: ${err.message}`,
            createdAt: new Date().toISOString(),
          },
        ]);
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
      setAttachments([]);
      router.refresh();
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[var(--ui-color-99caaa3535,#07060a)]">
      {/* Top Header Bar */}
      <header className="h-12 border-b border-white/10 px-4 flex items-center justify-between bg-[var(--ui-color-dfb660dae9,#0b0a12)] flex-shrink-0">
        <div className="flex items-center gap-3 pl-10 md:pl-0">
          <ModelSelector
            models={models}
            selectedModelId={selectedModelId}
            onSelectModel={handleSelectModel}
            disabled={isStreaming}
          />
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
          <div className="hidden sm:flex items-center gap-1.5 px-2 py-0.5 border border-viola-500/30 bg-viola-950/30 text-viola-300">
            <span className="w-1.5 h-1.5 bg-viola-400 animate-ping" />
            <span data-ui-copy="copy-5ca40a3d6e2e">MEMORY_ACTIVE</span>
          </div>
          <span className="hidden md:inline text-white/30" data-ui-copy="copy-accfd6b0ecea">|</span>
          <span className="hidden md:inline text-[10px]" data-ui-copy="copy-9d597d31b41a">9ROUTER INFERENCE GATEWAY</span>
        </div>
      </header>

      {/* Messages Scroll View */}
      <div className="flex-1 overflow-y-auto bg-tech-grid">
        {!hydrated ? (
          <div className="h-full flex items-center justify-center"><PixelLoader label="LOADING WORKSPACE" /></div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center max-w-3xl mx-auto">
            {/* Terminal Badge Header */}
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--ui-color-89b672bbce,#0f0e18)] border border-white/15 text-white text-xs font-mono mb-4">
              <Terminal className="w-3.5 h-3.5 text-viola-400" />
              <span data-ui-copy="copy-2506eac3ddde">VIOLA AI // WORKSPACE ENVIRONMENT READY</span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-white mb-2 font-sans" data-ui-copy="copy-910de5b9c25e">
              Intelligent Workspace & Persistent Memory
            </h1>
            <p className="text-xs text-muted-foreground max-w-lg mb-8 font-mono leading-relaxed" data-ui-copy="copy-b39afed62387">
              Durable Markdown context across conversations. Explicit memory updates. Full multi-model routing.
            </p>

            {/* Sharp Starter Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full text-left font-mono">
              {STARTER_PROMPTS.map((starter, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSend(starter.prompt)}
                  className="p-3.5 bg-[var(--ui-color-a024da7394,#0d0c15)] hover:bg-[var(--ui-color-97a7fb52bd,#141220)] border border-white/10 hover:border-viola-500/50 transition text-left group flex flex-col justify-between"
                >
                  <div>
                    <div className="text-[10px] text-viola-400 font-mono tracking-wider mb-2">
                      [{starter.tag}]
                    </div>
                    <div className="font-semibold text-xs text-white mb-1 group-hover:text-viola-300 transition">
                      {starter.title}
                    </div>
                    <div className="text-[11px] text-muted-foreground font-sans leading-snug">
                      {starter.subtitle}
                    </div>
                  </div>

                  <div className="mt-4 pt-2 border-t border-white/5 flex items-center justify-between text-[10px] text-viola-400">
                    <span data-ui-copy="copy-518639784727">EXECUTE PROMPT</span>
                    <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {messages.map((msg, index) => (
              <MessageItem key={index} {...msg} />
            ))}

            {/* Active Streaming Indicator */}
            {isStreaming && (
              <div className="py-4 px-4 md:px-8 bg-[var(--ui-color-dfb660dae9,#0b0a12)] border-y border-white/10">
                <div className="max-w-4xl mx-auto flex gap-3">
                  <div className="w-6 h-6 bg-viola-600 text-white flex items-center justify-center font-mono text-[10px] flex-shrink-0" data-ui-copy="copy-26c19dbf35b3">
                    AI
                  </div>
                  <div className="flex-1 space-y-2">
                    <PixelLoader label="QUERYING MEMORY & EXECUTING MODEL" />
                    {activeTools.length > 0 && (
                      <ThinkingTrace toolCalls={activeTools} isThinking={true} />
                    )}
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input Composer */}
      <div className="p-3 md:p-4 bg-[var(--ui-color-8b969826d8,#090810)] border-t border-white/10 flex-shrink-0">
        <div className="max-w-4xl mx-auto">
          <div className="relative bg-[var(--ui-color-ff7179d5c2,#0c0b14)] border border-white/15 focus-within:border-viola-500 transition p-2">
            {attachments.length > 0 && <div className="mb-2 flex flex-wrap gap-1.5 px-2">{attachments.map((attachment) => <div key={attachment.id} className="flex items-center gap-1 border border-viola-500/40 bg-viola-950/30 px-2 py-1 text-[10px] text-viola-200"><span className="max-w-36 truncate">{attachment.originalName}</span><button type="button" onClick={async () => { await fetch(`/api/uploads/${attachment.id}`, { method: 'DELETE' }); setAttachments((current) => current.filter((item) => item.id !== attachment.id)); }}><X className="h-3 w-3" /></button></div>)}</div>}
             <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" multiple className="absolute inset-0 z-0 h-px w-px opacity-0" onChange={(event) => handleFiles(event.target.files)} />
             {mentionMatches.length > 0 && <div className="absolute bottom-full left-2 right-2 z-20 mb-1 border border-viola-500/40 bg-[var(--ui-color-ff7179d5c2,#0c0b14)] shadow-xl">{mentionMatches.map((client) => <button key={client.id} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => selectMention(client)} className="block w-full px-3 py-2 text-left text-[10px] text-white hover:bg-viola-950/70"><span className="text-viola-300">@{client.slug}</span><span className="ml-2 text-muted-foreground">{client.name}</span></button>)}</div>}
             <div className="relative">
               <div ref={mentionOverlayRef} aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words pl-2 pr-12 py-1 text-xs leading-normal text-white ${inputFocused ? 'invisible' : ''}`}>{input.split(/(@[a-z0-9-]+)/gi).map((part, index) => /^@[a-z0-9-]+$/i.test(part) ? <span key={index} className="text-sky-400">{part}</span> : part)}</div>
               <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={handleTextareaInput}
              onKeyDown={handleKeyDown}
               onPaste={handlePaste}
               onScroll={syncMentionScroll}
               onFocus={() => setInputFocused(true)}
               onBlur={() => setInputFocused(false)}
              placeholder="Type message, instruct memory update, or issue prompt..."
               className="relative z-10 w-full pl-2 pr-12 py-1 bg-transparent text-white caret-white placeholder-muted-foreground/40 text-xs font-sans focus:outline-none resize-none max-h-48 selection:bg-viola-500/40" data-ui-placeholder="copy-384bb328f4aa"
               />
             </div>

             <div className="absolute right-2 bottom-2 flex items-center gap-1.5">
                {clients.length > 0 && <select aria-label="Client context" value={selectedClientId} onChange={(event) => setSelectedClientId(event.target.value)} className="max-w-32 bg-[var(--ui-color-ff7179d5c2,#0c0b14)] border border-white/15 text-[10px] text-viola-200 p-1" data-ui-aria-label="copy-bb51c1839faf"><option value="" data-ui-copy="copy-aa1fcd456eb2">CLIENT: NONE</option>{clients.map((client) => <option key={client.id} value={client.id}>@{client.slug}</option>)}</select>}
               <button type="button" aria-label="Generate an image" aria-pressed={generateImage} onClick={() => setGenerateImage(value => !value)} disabled={uploading || isStreaming} className={`relative z-10 p-1.5 border ${generateImage ? 'border-viola-400 text-viola-200' : 'border-white/15 text-muted-foreground'}`} title="Generate an image"><ImageIcon className="h-3.5 w-3.5" /></button>
               <button type="button" disabled={uploading || isStreaming || attachments.length >= 5} onClick={() => fileInputRef.current?.click()} className="relative z-10 p-1.5 border border-white/15 text-muted-foreground hover:text-white disabled:opacity-30" title="Attach image or PDF" data-ui-title="copy-20bfd33e0b57"><Paperclip className="h-3.5 w-3.5" /></button>
              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStop}
                  className="px-2 py-1 bg-red-950/60 hover:bg-red-900 border border-red-500/40 text-red-300 font-mono text-[11px] flex items-center gap-1 transition"
                  title="Stop generating" data-ui-title="copy-8ed40b05308e"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span data-ui-copy="copy-f7d610716852">STOP</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={(!input.trim() && !attachments.length) || uploading}
                  onClick={() => handleSend()}
                  className="px-2.5 py-1 bg-viola-600 hover:bg-viola-500 border border-viola-400 text-white font-mono text-[11px] disabled:opacity-25 disabled:cursor-not-allowed transition flex items-center gap-1"
                  title="Send message" data-ui-title="copy-e6157236676b"
                >
                  <span>{uploading ? <span data-ui-copy="copy-8c32a0961920">{"UPLOADING..."}</span> : <span data-ui-copy="copy-a939e9b679a8">{"SEND"}</span>}</span>
                  <Send className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono text-muted-foreground px-1">
            <span data-ui-copy="copy-92deb9c2a78b">SHIFT+ENTER FOR NEWLINE · ENTER TO SEND</span>
            <span className="text-emerald-400" data-ui-copy="copy-8b276f4068ce">AUTONOMOUS MEMORY & MYSQL TELEMETRY ACTIVE</span>
          </div>
        </div>
      </div>
    </div>
  );
}
