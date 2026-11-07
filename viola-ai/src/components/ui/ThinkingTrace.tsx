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
    <div className="w-full my-2 border border-white/10 bg-[#06050a] font-mono">
      {/* Header Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-3 py-1.5 bg-[#0b0a12] hover:bg-[#12101c] text-xs text-muted-foreground hover:text-white transition"
      >
        <div className="flex items-center gap-2">
          <Terminal className={`w-3.5 h-3.5 text-viola-400 ${isThinking ? 'animate-pulse' : ''}`} />
          <span className={isThinking ? 'animate-shimmer-text font-bold text-[11px]' : 'text-white/90 text-[11px]'}>
            {isThinking
              ? '// EXECUTING MEMORY & REASONING TRACE...'
              : `// MEMORY TRACE [${toolCalls.length} OPS]`}
          </span>
        </div>

        <div className="flex items-center gap-2 text-[10px]">
          <span className="text-viola-400">[{isOpen ? 'HIDE' : 'VIEW'}]</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-white' : ''
            }`}
          />
        </div>
      </button>

      {/* Expandable Trace Timeline */}
      {isOpen && (
        <div className="p-3 border-t border-white/10 space-y-2 text-xs bg-[#07060c]">
          {toolCalls.map((tc, idx) => {
            const isRead = tc.name === 'memory_read' || tc.name === 'memory_list';
            const isDone = Boolean(tc.result);

            return (
              <div key={idx} className="p-2 border border-white/10 bg-[#0a0912] space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="text-viola-400 font-bold text-[11px]">&gt; {tc.name}</span>
                    {tc.arguments?.path && (
                      <span className="text-muted-foreground text-[11px]">
                        [{tc.arguments.path}]
                      </span>
                    )}
                  </div>

                  <span className="text-[10px] font-mono">
                    {isDone ? (
                      <span className="text-emerald-400">[SUCCESS]</span>
                    ) : (
                      <span className="text-amber-400 flex items-center gap-1">
                        <Loader2 className="w-2.5 h-2.5 animate-spin" /> [RUNNING]
                      </span>
                    )}
                  </span>
                </div>

                {tc.result?.message && (
                  <div className="text-[10px] text-emerald-400/90 pl-3">
                    OK: {tc.result.message}
                  </div>
                )}

                {tc.result?.error && (
                  <div className="text-[10px] text-red-400 pl-3">
                    ERR: {tc.result.error}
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

