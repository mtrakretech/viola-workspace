import React, { useState, useMemo, useEffect } from 'react';
import { ClientFile, FeedItem, InspirationItem } from '../../types';
import { Search, X, FileText, Newspaper, ArrowRight, Play, Lightbulb, CalendarDays, Clapperboard, Users } from 'lucide-react';

interface UniversalSearchModalProps {
  onClose: () => void;
  files: ClientFile[];
  feedItems: FeedItem[];
  inspirationItems?: InspirationItem[];
  onOpenBrief: () => void;
  onOpenAssets: () => void;
  onOpenCalendar: () => void;
  onOpenProduction: () => void;
  onOpenInspiration?: (clientId?: string) => void;
}

const CATEGORY_TABS = ['All', 'Inspiration', 'Files', 'Dispatches', 'Calendar', 'Production', 'Client Assets', 'Social Brief'] as const;

export const UniversalSearchModal: React.FC<UniversalSearchModalProps> = ({
  onClose,
  files,
  feedItems,
  inspirationItems = [],
  onOpenBrief,
  onOpenAssets,
  onOpenCalendar,
  onOpenProduction,
  onOpenInspiration,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORY_TABS)[number]>('All');

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const allSearchItems = useMemo(() => {
    const inspItems = inspirationItems.map((item) => ({
      id: `insp_${item.id}`,
      title: item.title,
      subtitle: `${item.clientName || 'Inspiration'} · ${item.category} · ${(item.note || '').slice(0, 60)}...`,
      category: 'Inspiration' as const,
      icon: Lightbulb,
      color: '#f59e0b',
      onClick: () => {
        onClose();
        if (onOpenInspiration) onOpenInspiration(item.clientId);
      },
    }));

    const fileItems = files.map((f) => ({
      id: `file_${f.id}`,
      title: f.name,
      subtitle: `${f.folder} · ${f.size} · Version ${f.version}`,
      category: 'Files' as const,
      icon: f.folder === 'Videos' ? Play : FileText,
      color: '#f59e0b',
      onClick: () => {
        onClose();
        onOpenAssets();
      },
    }));

    const dispatchItems = feedItems.map((d) => ({
      id: `dispatch_${d.id}`,
      title: d.title || d.content.slice(0, 40) || 'Studio Dispatch',
      subtitle: d.summary || `${d.authorName} · ${d.timestamp}`,
      category: 'Dispatches' as const,
      icon: Newspaper,
      color: '#ec4899',
      onClick: () => {
        onClose();
      },
    }));

    const sectionItems = [
      { id: 'section_calendar', title: 'Calendar', subtitle: 'Open the editorial and production calendar', category: 'Calendar' as const, icon: CalendarDays, color: '#60a5fa', onClick: () => { onClose(); onOpenCalendar(); } },
      { id: 'section_production', title: 'Production Team', subtitle: 'Open production schedules and crew assignments', category: 'Production' as const, icon: Clapperboard, color: '#a78bfa', onClick: () => { onClose(); onOpenProduction(); } },
      { id: 'section_client_assets', title: 'Client Assets', subtitle: 'Search client files and creative assets', category: 'Client Assets' as const, icon: FileText, color: '#22d3ee', onClick: () => { onClose(); onOpenAssets(); } },
      { id: 'section_social_brief', title: 'Social Media Brief', subtitle: 'Open a brief for a social campaign', category: 'Social Brief' as const, icon: Users, color: '#f472b6', onClick: () => { onClose(); onOpenBrief(); } },
    ];

    return [
      ...inspItems,
      ...fileItems,
      ...dispatchItems,
      ...sectionItems,
      {
        id: 'brief_quick',
        title: 'Client Brief Directives',
        subtitle: 'Production requirements & branding parameters',
        category: 'Files' as const,
        icon: FileText,
        color: '#10b981',
        onClick: () => {
          onClose();
          onOpenBrief();
        },
      },
    ];
  }, [inspirationItems, files, feedItems, onClose, onOpenAssets, onOpenBrief, onOpenInspiration, onOpenCalendar, onOpenProduction]);

  const filteredResults = useMemo(() => {
    return allSearchItems.filter((item) => {
      const matchesQuery = 
        item.title.toLowerCase().includes(query.toLowerCase()) ||
        item.subtitle.toLowerCase().includes(query.toLowerCase());
      const matchesCat = category === 'All' || item.category === category;
      return matchesQuery && matchesCat;
    });
  }, [allSearchItems, query, category]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh] sm:pt-[15vh]">
      <button
        type="button"
        aria-label="Close search"
        onClick={onClose}
        className="absolute inset-0 bg-black/20 backdrop-blur-[2px]"
      />
      <div className="relative z-10 w-full max-w-[min(92vw,520px)] animate-in fade-in zoom-in-[0.98] duration-200 text-white">
        <div className="relative flex h-12 items-center gap-3 rounded-full border border-white/15 bg-zinc-950/55 px-4 shadow-[0_12px_36px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl backdrop-saturate-150">
          <Search size={18} className="shrink-0 text-zinc-400" aria-hidden="true" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search or Ask"
            aria-label="Search or Ask"
            className="relative z-10 min-w-0 flex-1 bg-transparent text-sm font-normal tracking-tight text-white outline-none placeholder:text-zinc-400"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="relative z-10 rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {query.trim() && <div className="mt-2 max-h-[62vh] overflow-hidden rounded-2xl border border-white/10 bg-[#101016]/90 shadow-2xl backdrop-blur-2xl">
        <div className="grid grid-cols-4 gap-1 border-b border-white/[0.07] px-3 py-2">
          {CATEGORY_TABS.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`min-w-0 px-1.5 py-1 rounded-full text-[10px] leading-3 font-medium transition-colors cursor-pointer ${
                category === cat
                  ? 'bg-white/12 text-white'
                  : 'text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Search Results List */}
        <div className="max-h-[48vh] overflow-y-auto p-2">
          {filteredResults.length === 0 ? (
            <div className="px-3 py-7 text-center text-xs text-zinc-400">
              No matching workspace records.
            </div>
          ) : (
            filteredResults.map((res) => {
              const Icon = res.icon;
              return (
                <button
                  type="button"
                  key={res.id}
                  onClick={res.onClick}
                  className="w-full p-2.5 rounded-xl text-left hover:bg-white/[0.06] cursor-pointer flex items-center justify-between gap-3 group transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border border-white/[0.06]"
                      style={{ backgroundColor: `${res.color}15`, color: res.color }}
                    >
                      <Icon size={18} />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-medium text-sm text-white truncate">
                          {res.title}
                        </h4>
                        <span className="px-1.5 py-0.5 rounded-md font-mono text-[9px] uppercase tracking-wider text-zinc-400 bg-white/[0.06]">
                          {res.category}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 truncate mt-0.5">
                        {res.subtitle}
                      </p>
                    </div>
                  </div>

                  <ArrowRight size={15} className="text-zinc-500 group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
                </button>
              );
            })
          )}
        </div>

        </div>}
      </div>
    </div>
  );
};
