'use client';

import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Copy, Check, Terminal, User, Cpu, Coins } from 'lucide-react';
import { ThinkingTrace } from '@/components/ui/ThinkingTrace';
import { CodeBlock } from './CodeBlock';

export interface ToolCallRecord {
  name: string;
  arguments: any;
  result: any;
}

export interface MessageProps {
  id?: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  toolCalls?: ToolCallRecord[];
  tokens?: {
    prompt: number;
    completion: number;
    total: number;
    cost: number;
  };
  modelId?: string;
  createdAt?: string | Date;
  attachments?: { id: string; originalName: string; mimeType: string; sizeBytes: number }[];
}

export function MessageItem({ role, content, toolCalls, tokens, modelId, createdAt, attachments }: MessageProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const isUser = role === 'user';
  // UTC ISO output is identical during server render and browser hydration.
  const timeFormatted = createdAt ? new Date(createdAt).toISOString().slice(11, 19) : '';

  return (
    <div className={`px-4 py-3 md:px-8 ${isUser ? 'bg-transparent' : 'bg-[var(--ui-color-8b969826d8,#090810)]/70'}`}>
      <div className={`mx-auto flex max-w-4xl gap-3 ${isUser ? 'justify-end' : ''}`}>
        {/* Avatar Box */}
        <div className="flex-shrink-0 pt-0.5">
          {isUser ? (
            <div className="w-6 h-6 bg-white/10 border border-white/20 text-white flex items-center justify-center font-mono text-[10px]" data-ui-copy="copy-56d6e2c3bc15">
              U
            </div>
          ) : (
            <div className="w-6 h-6 bg-viola-600 border border-viola-400 text-white flex items-center justify-center font-mono text-[10px]" data-ui-copy="copy-22045983695e">
              AI
            </div>
          )}
        </div>

        {/* Message Content */}
        <div className={`min-w-0 space-y-2 ${isUser ? 'max-w-3xl' : 'flex-1'}`}>
          {/* Header Tag */}
          <div className="flex items-center justify-between font-mono text-[10px]">
            <div className="flex items-center gap-2">
              <span className={`font-bold tracking-wider ${isUser ? 'text-white/80' : 'text-viola-300'}`}>
                {isUser ? <span data-ui-copy="copy-7f86cbf07b08">{"[USER]"}</span> : <span data-ui-copy="copy-093addd7bbad">{"[VIOLA_AI]"}</span>}
              </span>
              {timeFormatted && (
                <span className="text-muted-foreground">{timeFormatted}</span>
              )}
            </div>

            {!isUser && content && (
              <button
                type="button"
                onClick={handleCopy}
                className="px-1.5 py-0.5 border border-white/10 hover:border-white/30 text-muted-foreground hover:text-white transition flex items-center gap-1 font-mono text-[10px]"
                title="Copy entire response" data-ui-title="copy-6d50a096ab9a"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? <span data-ui-copy="copy-945093577b4a">{"COPIED"}</span> : <span data-ui-copy="copy-4a220259319c">{"COPY"}</span>}</span>
              </button>
            )}
          </div>

          {/* Thinking & Memory Operations Trace */}
          {toolCalls && toolCalls.length > 0 && (
            <ThinkingTrace toolCalls={toolCalls} />
          )}

          {attachments && attachments.length > 0 && <div className="flex flex-wrap gap-2">{attachments.map((attachment) => attachment.mimeType.startsWith('image/') ? <a key={attachment.id} href={`/api/uploads/${attachment.id}`} target="_blank" rel="noreferrer" className="block overflow-hidden border border-viola-500/40 bg-[var(--ui-color-5053fddbe1,#06050a)]"><img src={`/api/uploads/${attachment.id}`} alt={attachment.originalName} className="max-h-96 max-w-full object-contain" /><span className="block truncate px-2 py-1 text-[10px] text-viola-200">{attachment.originalName}</span></a> : <a key={attachment.id} href={`/api/uploads/${attachment.id}`} target="_blank" rel="noreferrer" className="border border-white/15 bg-[var(--ui-color-5053fddbe1,#06050a)] px-3 py-2 text-[10px] text-viola-200"><span data-ui-copy="copy-dbe6e9f04bfa">PDF | </span>{attachment.originalName}</a>)}</div>}

          {/* Markdown Content */}
          {content && (
            <div dir="auto" className={`prose prose-invert max-w-none border p-4 text-xs leading-relaxed break-words font-sans text-start shadow-sm ${isUser ? 'border-viola-400/30 bg-viola-950/30' : 'border-white/10 bg-[var(--ui-color-a024da7394,#0d0c15)]'}`}>
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  pre: ({ children }) => <>{children}</>,
                  p: ({ children }) => <p className="mb-2.5 last:mb-0 text-white/90">{children}</p>,
                  ul: ({ children }) => <ul className="list-disc ps-4 mb-2.5 space-y-1 text-white/90">{children}</ul>,
                  ol: ({ children }) => <ol className="list-decimal ps-4 mb-2.5 space-y-1 text-white/90">{children}</ol>,
                  li: ({ children }) => <li>{children}</li>,
                  table: ({ children }) => (
                    <div className="overflow-x-auto my-3 border border-white/15 bg-[var(--ui-color-8b969826d8,#090810)]">
                      <table className="min-w-full divide-y divide-white/10 text-xs text-start font-mono">
                        {children}
                      </table>
                    </div>
                  ),
                  th: ({ children }) => <th className="px-3 py-2 bg-white/5 font-semibold text-white border-r border-white/10 last:border-r-0 uppercase text-[10px] tracking-wider">{children}</th>,
                  td: ({ children }) => <td className="px-3 py-2 border-t border-r border-white/10 last:border-r-0 text-white/90">{children}</td>,
                  blockquote: ({ children }) => (
                    <blockquote className="border-s-2 border-viola-500 ps-3 italic text-muted-foreground my-2">
                      {children}
                    </blockquote>
                  ),
                  a: ({ href, children }) => (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="text-viola-400 hover:text-viola-300 underline font-medium font-mono">
                      {children}
                    </a>
                  ),
                  code({ node, inline, className, children, ...props }: any) {
                    const match = /language-(\w+)/.exec(className || '');
                    const codeContent = String(children).replace(/\n$/, '');

                    if (!inline && (match || codeContent.includes('\n'))) {
                      return (
                        <CodeBlock
                          language={match ? match[1] : 'text'}
                          value={codeContent}
                        />
                      );
                    }

                    return (
                      <code className={className} {...props}>
                        {children}
                      </code>
                    );
                  },
                }}
              >
                {content}
              </ReactMarkdown>
            </div>
          )}

          {/* Token Usage, Cost & Persistence Telemetry */}
          {!isUser && (tokens || modelId) && (
            <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] select-none">
              <div className="flex flex-wrap items-center gap-2">
                {tokens && (
                  <>
                    <div className="flex items-center gap-1 px-2 py-0.5 border border-white/15 bg-white/5 text-white/80">
                      <Cpu className="w-3 h-3 text-viola-400" />
                       <span>{tokens.total.toLocaleString('en-US')}<span data-ui-copy="copy-c93c9aece9a3">TOKENS</span></span>
                      <span className="text-white/40">({tokens.prompt}p / {tokens.completion}c)</span>
                    </div>

                    <div className="flex items-center gap-1 px-2 py-0.5 border border-emerald-500/30 bg-emerald-950/30 text-emerald-300 font-bold">
                      <Coins className="w-3 h-3 text-emerald-400" />
                      <span><span data-ui-copy="copy-5210fc6d58d3">EST. SPEND: $</span>{tokens.cost < 0.001 ? tokens.cost.toFixed(6) : tokens.cost.toFixed(4)}</span>
                    </div>
                  </>
                )}

                {modelId && (
                  <div className="flex items-center gap-1 px-2 py-0.5 border border-viola-500/30 bg-viola-950/30 text-viola-300 truncate max-w-[200px]">
                    <span>{modelId}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1 text-emerald-400/90 text-[10px]">
                <Check className="w-3 h-3 text-emerald-400" />
                <span data-ui-copy="copy-d05421e9ab20">SAVED TO MYSQL</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
