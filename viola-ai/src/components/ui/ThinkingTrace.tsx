'use client';

import { useState } from 'react';
import { Terminal, ChevronDown, Check, Loader2, Database, ArrowRight } from 'lucide-react';
import { ToolCallRecord } from '@/components/chat/MessageItem';

interface ThinkingTraceProps {
  toolCalls?: ToolCallRecord[];
  isThinking?: boolean;
}

export function ThinkingTrace({ toolCalls = [], isThinking = false }: ThinkingTraceProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (toolCalls.length === 0 && !isThinking) return null;

  return (
    <div className="w-full my-2 border border-white/10 bg-[var(--ui-color-5053fddbe1,#06050a)] font-mono">
      {/* Header Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-3 py-1.5 bg-[var(--ui-color-dfb660dae9,#0b0a12)] hover:bg-[var(--ui-color-3397d771fe,#12101c)] text-xs text-muted-foreground hover:text-white transition"
      >
        <div className="flex items-center gap-2">
          <Terminal className={`w-3.5 h-3.5 text-viola-400 ${isThinking ? 'animate-pulse' : ''}`} />
          <span className={isThinking ? 'animate-shimmer-text font-bold text-[11px]' : 'text-white/90 text-[11px]'}>
            {isThinking
              ? <span data-ui-copy="copy-8676b8c45889">{"// EXECUTING MEMORY & REASONING TRACE..."}</span>
              : `// MEMORY TRACE [${toolCalls.length} OPS]`}
          </span>
        </div>

        <div className="flex items-center gap-2 text-[10px]">
          <span className="text-viola-400">[{isOpen ? <span data-ui-copy="copy-ad514ac7fef1">{"HIDE"}</span> : <span data-ui-copy="copy-508059028021">{"VIEW"}</span>}]</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-white' : ''
            }`}
          />
        </div>
      </button>

      {/* Expandable Trace Timeline */}
      {isOpen && (
        <div className="p-3 border-t border-white/10 space-y-2 text-xs bg-[var(--ui-color-d4710a70a0,#07060c)]">
          {toolCalls.map((tc, idx) => {
            const isRead = tc.name === 'memory_read' || tc.name === 'memory_list';
            const isDone = Boolean(tc.result);

            return (
              <div key={idx} className="p-2 border border-white/10 bg-[var(--ui-color-8b0b82a1b8,#0a0912)] space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="text-viola-400 font-bold text-[11px]"><span data-ui-copy="copy-bd465a1577a2">&gt; </span>{tc.name}</span>
                    {tc.arguments?.path && (
                      <span className="text-muted-foreground text-[11px]">
                        [{tc.arguments.path}]
                      </span>
                    )}
                  </div>

                  <span className="text-[10px] font-mono">
                    {isDone ? (
                      <span className="text-emerald-400" data-ui-copy="copy-93b343abf987">[SUCCESS]</span>
                    ) : (
                      <span className="text-amber-400 flex items-center gap-1">
                        <Loader2 className="w-2.5 h-2.5 animate-spin" /><span data-ui-copy="copy-dc585cd19ad3">[RUNNING]
                      </span></span>
                    )}
                  </span>
                </div>

                {tc.result?.message && (
                  <div className="text-[10px] text-emerald-400/90 pl-3"><span data-ui-copy="copy-ce832d36be31">OK: </span>{tc.result.message}
                  </div>
                )}

                {tc.result?.error && (
                  <div className="text-[10px] text-red-400 pl-3"><span data-ui-copy="copy-1e4da7fa2465">ERR: </span>{tc.result.error}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

