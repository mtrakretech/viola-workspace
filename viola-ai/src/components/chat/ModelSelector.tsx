'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Check, Search, Cpu, Zap, Layers } from 'lucide-react';

export interface ModelOption {
  modelId: string;
  displayName: string;
  contextSize?: number | null;
  supportsTools?: boolean;
}

interface ModelSelectorProps {
  models: ModelOption[];
  selectedModelId: string;
  onSelectModel: (modelId: string) => void;
  disabled?: boolean;
}

const PROVIDER_TABS = [
  { id: 'ALL', label: 'ALL' },
  { id: 'cx', label: 'GPT-5.x (CX)' },
  { id: 'ag', label: 'CLAUDE / GEMINI (AG)' },
  { id: 'gc', label: 'GEMINI 3.x (GC)' },
  { id: 'nvidia', label: 'DEEPSEEK / NVIDIA' },
  { id: 'ocg', label: 'OCG' },
  { id: 'cf', label: 'CLOUDFLARE' },
  { id: 'ollama', label: 'OLLAMA' },
  { id: 'openrouter', label: 'OPENROUTER' },
];

export function ModelSelector({
  models,
  selectedModelId,
  onSelectModel,
  disabled = false,
}: ModelSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('ALL');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedModel = models.find((m) => m.modelId === selectedModelId) || models[0];

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredModels = useMemo(() => {
    return models.filter((m) => {
      // Tab filter
      if (activeTab !== 'ALL') {
        if (activeTab === 'cx' && !m.modelId.startsWith('cx/')) return false;
        if (activeTab === 'ag' && !m.modelId.startsWith('ag/')) return false;
        if (activeTab === 'gc' && !m.modelId.startsWith('gc/')) return false;
        if (activeTab === 'nvidia' && !m.modelId.startsWith('nvidia/')) return false;
        if (activeTab === 'ocg' && !m.modelId.startsWith('ocg/')) return false;
        if (activeTab === 'cf' && !m.modelId.startsWith('cf/')) return false;
        if (activeTab === 'ollama' && !m.modelId.startsWith('ollama/')) return false;
        if (activeTab === 'openrouter' && !m.modelId.startsWith('openrouter/')) return false;
      }

      // Search filter
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        m.displayName.toLowerCase().includes(s) ||
        m.modelId.toLowerCase().includes(s)
      );
    });
  }, [models, search, activeTab]);

  return (
    <div className="relative font-sans" ref={dropdownRef}>
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 bg-[var(--ui-color-29686f75bd,#0e0d14)] hover:bg-[var(--ui-color-e2c052dc42,#151320)] border border-white/15 text-xs text-white transition disabled:opacity-50 disabled:cursor-not-allowed group"
      >
        <div className="w-2 h-2 bg-viola-400" />
        <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground" data-ui-copy="copy-f71cc26fe16d">MODEL:</span>
        <span className="font-medium text-white tracking-tight">
          {selectedModel?.displayName || selectedModelId || <span data-ui-copy="copy-ca492ce93c70">{"Select Model"}</span>}
        </span>
        <span className="font-mono text-[10px] text-viola-400/80 px-1 border border-viola-500/30 bg-viola-950/40 truncate max-w-[140px]">
          {selectedModel?.modelId || ''}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 ml-1 text-muted-foreground group-hover:text-white transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-white' : ''
          }`}
        />
      </button>

      {/* Dropdown Command Palette */}
      {isOpen && (
        <div className="absolute left-0 top-full mt-1 w-96 bg-[var(--ui-color-34bb727e5b,#0c0b12)] border border-white/20 shadow-2xl z-50 animate-fade-up font-mono">
          {/* Search Box */}
          <div className="p-2 border-b border-white/10 bg-[var(--ui-color-99caaa3535,#07060a)]">
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 absolute left-2.5 text-muted-foreground" />
              <input
                type="text"
                autoFocus
                placeholder="SEARCH 89+ 9ROUTER MODELS (e.g. gpt-5.6, sonnet)..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-2 py-1.5 bg-[var(--ui-color-ca89e549de,#12101a)] border border-white/10 text-xs text-white placeholder-muted-foreground/50 focus:outline-none focus:border-viola-500" data-ui-placeholder="copy-b570a35a837c"
              />
            </div>
          </div>

          {/* Quick Category Filter Bar */}
          <div className="p-1.5 border-b border-white/10 bg-[var(--ui-color-8b969826d8,#090810)] flex items-center gap-1 overflow-x-auto text-[9px]">
            {PROVIDER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-1.5 py-0.5 whitespace-nowrap transition uppercase font-bold ${
                  activeTab === tab.id
                    ? 'bg-viola-600 text-white'
                    : 'text-muted-foreground hover:text-white hover:bg-white/5'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Model List */}
          <div className="max-h-72 overflow-y-auto divide-y divide-white/5">
            {filteredModels.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted-foreground" data-ui-copy="copy-c6fd2b1ce3f2">
                NO MODELS MATCHING FILTER
              </div>
            ) : (
              filteredModels.map((model) => {
                const isSelected = model.modelId === selectedModelId;
                return (
                  <button
                    key={model.modelId}
                    type="button"
                    onClick={() => {
                      onSelectModel(model.modelId);
                      setIsOpen(false);
                      setSearch('');
                    }}
                    className={`w-full p-2 text-left transition flex items-start justify-between gap-2 ${
                      isSelected
                        ? 'bg-viola-950/60 border-l-2 border-viola-400 text-white'
                        : 'hover:bg-white/[0.03] text-muted-foreground hover:text-white'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white truncate">
                          {model.modelId}
                        </span>
                        {isSelected && <Check className="w-3 h-3 text-viola-400 flex-shrink-0" />}
                      </div>

                      <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                        <span className="text-white/80">{model.displayName}</span>
                        {model.contextSize && (
                          <span className="px-1 border border-white/10 bg-white/5">
                            {Math.round(model.contextSize / 1000)}K
                          </span>
                        )}
                        {model.supportsTools !== false && (
                          <span className="text-viola-400" data-ui-copy="copy-3c28df914255">TOOLS</span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer Bar */}
          <div className="p-2 bg-[var(--ui-color-99caaa3535,#07060a)] border-t border-white/10 flex items-center justify-between text-[10px] text-muted-foreground">
            <span>{filteredModels.length}<span data-ui-copy="copy-11466d0e5c7f">MODELS DISPLAYED</span></span>
            <span className="text-viola-400" data-ui-copy="copy-d200587f0537">9ROUTER LIVE GATEWAY</span>
          </div>
        </div>
      )}
    </div>
  );
}
