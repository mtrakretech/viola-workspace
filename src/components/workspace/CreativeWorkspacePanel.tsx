import React, { useState } from 'react';
import { 
  InspirationItem, 
  ClientFile, 
  ClientBriefData 
} from '../../types';
import { VIOLA_CLIENTS } from '../../data/mockData';
import { 
  Lightbulb, 
  FileText, 
  HardDrive, 
  Users, 
  Sparkles, 
  Search, 
  Plus, 
  ExternalLink, 
  Download, 
  ArrowUpRight, 
  Folder, 
  FileCode, 
  Film, 
  Image as ImageIcon,
  Heart,
  Pin,
  Clock,
  Layers,
  Building2,
} from 'lucide-react';

export interface CreativeWorkspacePanelProps {
  inspirationItems: InspirationItem[];
  clientFiles: ClientFile[];
  clientBrief: ClientBriefData;
  onOpenInspiration?: (clientId?: string) => void;
  onOpenBrief?: () => void;
  onOpenAssets?: () => void;
  activeTab?: WorkspaceTab;
  onActiveTabChange?: (tab: WorkspaceTab) => void;
}

export type WorkspaceTab = 'all' | 'inspiration' | 'clients' | 'udrive';

export const CreativeWorkspacePanel: React.FC<CreativeWorkspacePanelProps> = ({
  inspirationItems,
  clientFiles,
  clientBrief,
  onOpenInspiration,
  onOpenBrief,
  onOpenAssets,
  activeTab: controlledActiveTab,
  onActiveTabChange,
}) => {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(controlledActiveTab || 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspirationFilter, setInspirationFilter] = useState<string>('all');
  const [fileFilter, setFileFilter] = useState<string>('all');

  React.useEffect(() => {
    if (controlledActiveTab) setActiveTab(controlledActiveTab);
  }, [controlledActiveTab]);

  const changeActiveTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    onActiveTabChange?.(tab);
  };

  // Filtered inspirations
  const filteredInspirations = inspirationItems.filter((item) => {
    const matchesSearch = 
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.clientName && item.clientName.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCategory = inspirationFilter === 'all' || item.industryType === inspirationFilter;
    return matchesSearch && matchesCategory;
  });

  // Filtered files
  const filteredFiles = clientFiles.filter((file) => {
    const matchesSearch = 
      file.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      file.clientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (file.folderName && file.folderName.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCategory = fileFilter === 'all' || file.folderName?.toLowerCase() === fileFilter.toLowerCase();
    return matchesSearch && matchesCategory;
  });

  // Agency clients
  const activeClients = VIOLA_CLIENTS.filter((c) => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.industry.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="h-full flex flex-col bg-[#FAF7FC] dark:bg-[#0A0A0B] text-zinc-900 dark:text-zinc-100 overflow-hidden font-sans select-none transition-colors">
      
      {/* Top Workspace Bar */}
      <div className="shrink-0 px-6 pt-5 pb-4 border-b border-zinc-200/90 dark:border-white/10 bg-white/80 dark:bg-[#0C0812]/80 backdrop-blur-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#f4e8be] via-amber-200 to-[#fdf8e6] p-[1.5px] shadow-sm shadow-[#f4e8be]/20 shrink-0">
              <div className="w-full h-full rounded-[14px] bg-white dark:bg-[#0E0B16] flex items-center justify-center text-amber-800 dark:text-[#f4e8be]">
                <Sparkles size={20} strokeWidth={2.2} />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-extrabold text-base sm:text-lg text-zinc-950 dark:text-white tracking-tight">
                  Creative & Client Workspace
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[#f4e8be]/30 text-amber-900 dark:text-[#f4e8be] font-mono text-[10px] font-bold uppercase tracking-wider">
                  HUB
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Inspiration Moodboards • Client Strategic Briefs • Cloud UDrive Assets
              </p>
            </div>
          </div>

          {/* Quick Header Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => onOpenInspiration?.()}
              className="px-3 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-zinc-200 dark:border-white/10 hover:border-[#f4e8be]/60 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <Plus size={14} />
              <span>Inspiration</span>
            </button>
            <button
              onClick={onOpenBrief}
              className="px-3 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-zinc-200 dark:border-white/10 hover:border-[#f4e8be]/60 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <FileText size={14} />
              <span>Brief</span>
            </button>
            <button
              onClick={onOpenAssets}
              className="px-3.5 py-1.5 rounded-xl bg-[#f4e8be] hover:bg-[#faefcb] text-zinc-950 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-sm shadow-[#f4e8be]/25"
            >
              <HardDrive size={14} />
              <span>Cloud UDrive</span>
            </button>
          </div>
        </div>

        {/* Search & Section Filter Tabs */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
          {/* Section Filter Pills */}
          <div className="flex items-center gap-1.5 bg-zinc-100 dark:bg-zinc-900/90 p-1 rounded-2xl border border-zinc-200 dark:border-white/10 w-full sm:w-auto overflow-x-auto no-scrollbar">
            <button
              onClick={() => changeActiveTab('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                activeTab === 'all'
                  ? 'bg-white dark:bg-[#1A1424] text-zinc-950 dark:text-[#f4e8be] shadow-xs'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Layers size={13} />
              <span>All Workspace</span>
            </button>
            <button
              onClick={() => changeActiveTab('inspiration')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                activeTab === 'inspiration'
                  ? 'bg-white dark:bg-[#1A1424] text-amber-800 dark:text-[#f4e8be] shadow-xs'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Lightbulb size={13} />
              <span>Inspiration</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                {inspirationItems.length}
              </span>
            </button>
            <button
              onClick={() => changeActiveTab('clients')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                activeTab === 'clients'
                  ? 'bg-white dark:bg-[#1A1424] text-violet-700 dark:text-violet-300 shadow-xs'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Users size={13} />
              <span>Clients & Briefs</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300">
                {VIOLA_CLIENTS.length}
              </span>
            </button>
            <button
              onClick={() => changeActiveTab('udrive')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                activeTab === 'udrive'
                  ? 'bg-white dark:bg-[#1A1424] text-cyan-700 dark:text-cyan-300 shadow-xs'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <HardDrive size={13} />
              <span>Cloud UDrive</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">
                {clientFiles.length}
              </span>
            </button>
          </div>

          {/* Quick Search */}
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search inspiration, clients, files..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-zinc-200 dark:border-white/10 text-xs text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-[#f4e8be]"
            />
          </div>
        </div>
      </div>

      {/* Main Workspace Body */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-6 space-y-8 pb-32">
        
        {/* ========================================================================= */}
        {/* SECTION 1: INSPIRATION GALLERY & MOODBOARDS                               */}
        {/* ========================================================================= */}
        {(activeTab === 'all' || activeTab === 'inspiration') && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-700 dark:text-[#f4e8be] flex items-center justify-center">
                  <Lightbulb size={18} />
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-base text-zinc-950 dark:text-white tracking-tight">
                    Creative Inspirations & Moodboards
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Curated visual directions, palette tokens, and campaign references
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => onOpenInspiration?.()}
                  className="text-xs font-semibold text-amber-700 dark:text-[#f4e8be] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Explore full library</span>
                  <ArrowUpRight size={14} />
                </button>
              </div>
            </div>

            {/* Inspiration Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredInspirations.slice(0, activeTab === 'all' ? 3 : 12).map((item) => (
                <div
                  key={item.id}
                  className="group rounded-3xl bg-white dark:bg-[#140F1D] border border-zinc-200/90 dark:border-white/10 overflow-hidden shadow-xs hover:shadow-lg transition-all flex flex-col"
                >
                  {/* Thumbnail / Image with overlay */}
                  <div className="relative aspect-[16/10] overflow-hidden bg-zinc-900">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    
                    {/* Top tags */}
                    <div className="absolute top-3 inset-x-3 flex items-center text-white">
                      <span className="px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md text-[10px] font-mono uppercase tracking-wider font-bold">
                        {item.industryType?.replace('_', ' ') || 'Editorial'}
                      </span>
                    </div>

                    {/* Bottom label on image */}
                    <div className="absolute bottom-3 inset-x-3 text-white">
                      <p className="text-[11px] font-mono text-zinc-300">
                        {item.clientName || 'General Agency'}
                      </p>
                      <h4 className="font-bold text-sm text-white line-clamp-1 leading-tight">
                        {item.title}
                      </h4>
                    </div>
                  </div>

                  {/* Card footer details */}
                  <div className="p-3.5 flex items-center justify-between text-xs border-t border-zinc-100 dark:border-white/5 bg-zinc-50/50 dark:bg-white/[0.02]">
                    <div className="flex items-center gap-3 text-zinc-500 dark:text-zinc-400 font-mono text-[11px]">
                      <span className="flex items-center gap-1">
                        <Heart size={12} className="text-rose-500 fill-rose-500/20" />
                        {item.likeCount || (item as any).likes || 18}
                      </span>
                      {item.isPinned && (
                        <span className="flex items-center gap-1 text-[#f4e8be]">
                          <Pin size={12} />
                          Pinned
                        </span>
                      )}
                    </div>
                    
                    <button
                      onClick={() => onOpenInspiration?.(item.clientId)}
                      className="text-xs font-bold text-zinc-900 dark:text-white hover:text-amber-800 dark:hover:text-[#f4e8be] transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <span>View</span>
                      <ExternalLink size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ========================================================================= */}
        {/* SECTION 2: CLIENT ROSTER & CLIENT STRATEGIC BRIEFS                       */}
        {/* ========================================================================= */}
        {(activeTab === 'all' || activeTab === 'clients') && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-violet-500/15 text-violet-700 dark:text-violet-300 flex items-center justify-center">
                  <Users size={18} />
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-base text-zinc-950 dark:text-white tracking-tight">
                    Agency Clients & Strategic Directives
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Active client partners, briefs, tone of voice & deliverable packages
                  </p>
                </div>
              </div>

              <button
                onClick={onOpenBrief}
                className="text-xs font-semibold text-violet-700 dark:text-violet-300 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Full Client Brief</span>
                <ArrowUpRight size={14} />
              </button>
            </div>

            {/* Strategic Client Brief Overview Banner */}
            <div className="rounded-3xl bg-gradient-to-br from-violet-950/20 via-purple-900/10 to-indigo-950/20 border border-violet-500/25 p-5 relative overflow-hidden">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2 max-w-xl">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/30 font-mono text-[10px] font-bold uppercase">
                      ACTIVE BRIEF DIRECTIVE
                    </span>
                    <span className="text-xs font-mono text-zinc-400">
                      Target: {clientBrief.deadline || '2026 Milestone'}
                    </span>
                  </div>
                  <h4 className="font-display font-extrabold text-lg text-white">
                    {clientBrief.clientName || 'Maison Noir Couture'} — Retainer System
                  </h4>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    {clientBrief.keyObjectives || 'High-fidelity brand elevation, campaign rollouts, and content direction.'}
                  </p>
                  
                  {/* Creative Tone Pills */}
                  {clientBrief.creativeTone && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {clientBrief.creativeTone.map((tone, idx) => (
                        <span key={idx} className="px-2.5 py-1 rounded-xl bg-white/10 text-white text-[10.5px] font-medium border border-white/10">
                          {tone}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="shrink-0 flex flex-col gap-2">
                  <button
                    onClick={onOpenBrief}
                    className="px-4 py-2 rounded-xl bg-white text-zinc-950 text-xs font-bold hover:bg-zinc-200 transition-colors cursor-pointer shadow-md text-center"
                  >
                    Open Strategic Brief
                  </button>
                  <span className="text-[11px] font-mono text-zinc-400 text-center">
                    Budget: {clientBrief.budget || '$45,000 Milestone'}
                  </span>
                </div>
              </div>
            </div>

            {/* Active Clients Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {activeClients.map((client) => {
                return (
                  <div
                    key={client.id}
                    className="p-4 rounded-3xl bg-white dark:bg-[#140F1D] border border-zinc-200/90 dark:border-white/10 shadow-xs hover:border-[#f4e8be]/60 transition-all flex flex-col justify-between group"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={client.avatar || client.logo}
                          alt={client.name}
                          className="w-12 h-12 rounded-2xl object-cover border border-zinc-200 dark:border-white/10 shadow-xs"
                        />
                        <div>
                          <h4 className="font-bold text-sm text-zinc-950 dark:text-white group-hover:text-amber-700 dark:group-hover:text-[#f4e8be] transition-colors leading-tight">
                            {client.name}
                          </h4>
                          <span className="text-[11px] font-mono text-zinc-400">
                            {client.industry} • {client.tier || 'Retainer'}
                          </span>
                        </div>
                      </div>

                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono text-[10px] font-bold border border-emerald-500/20">
                        {client.status || 'Active'}
                      </span>
                    </div>

                    <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 mt-3 leading-relaxed">
                      {client.description || 'Premium partner campaign and brand creative management.'}
                    </p>

                    <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-white/5">
                      <span className="text-[11px] font-mono text-zinc-400">
                        Account: {client.accountManager || 'Shahad'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ========================================================================= */}
        {/* SECTION 3: CLOUD UDRIVE ASSETS & BRAND VAULT                             */}
        {/* ========================================================================= */}
        {(activeTab === 'all' || activeTab === 'udrive') && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 flex items-center justify-center">
                  <HardDrive size={18} />
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-base text-zinc-950 dark:text-white tracking-tight">
                    Cloud UDrive Agency Vault
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    High-res exports, vector logos, font packages, and brand guideline books
                  </p>
                </div>
              </div>

              <button
                onClick={onOpenAssets}
                className="text-xs font-semibold text-cyan-700 dark:text-cyan-300 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Open Full UDrive</span>
                <ArrowUpRight size={14} />
              </button>
            </div>

            {/* Storage Metric Strip */}
            <div className="p-4 rounded-3xl bg-white dark:bg-[#140F1D] border border-zinc-200/90 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-zinc-500 dark:text-zinc-400">Storage Usage</span>
                  <span className="font-bold text-zinc-900 dark:text-white">14.8 GB / 100 GB (85.2 GB Free)</span>
                </div>
                <div className="w-full h-2 rounded-full bg-zinc-100 dark:bg-white/10 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-cyan-400 via-sky-500 to-[#f4e8be] rounded-full w-[15%]" />
                </div>
              </div>

              <div className="shrink-0 flex items-center gap-2">
                <button
                  onClick={onOpenAssets}
                  className="px-3.5 py-1.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold hover:bg-zinc-800 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Plus size={14} />
                  <span>Upload Asset</span>
                </button>
              </div>
            </div>

            {/* Files Grid / List */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredFiles.slice(0, activeTab === 'all' ? 6 : 18).map((file) => {
                const isImage = file.type?.includes('image') || file.name.endsWith('.png') || file.name.endsWith('.jpg') || file.name.endsWith('.svg');
                const isVideo = file.type?.includes('video') || file.name.endsWith('.mp4');

                return (
                  <div
                    key={file.id}
                    className="p-4 rounded-3xl bg-white dark:bg-[#140F1D] border border-zinc-200/90 dark:border-white/10 shadow-xs hover:border-cyan-400/50 transition-all flex flex-col justify-between group"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-cyan-500/10 dark:bg-cyan-500/20 text-cyan-600 dark:text-cyan-300 border border-cyan-400/20 flex items-center justify-center shrink-0">
                        {isVideo ? <Film size={20} /> : isImage ? <ImageIcon size={20} /> : <FileText size={20} />}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h4 className="font-bold text-xs sm:text-sm text-zinc-900 dark:text-white truncate group-hover:text-cyan-600 dark:group-hover:text-cyan-300 transition-colors">
                          {file.name}
                        </h4>
                        <div className="flex items-center gap-2 mt-1 text-[11px] font-mono text-zinc-400">
                          <span>{file.size}</span>
                          <span>•</span>
                          <span className="px-1.5 py-0.2 rounded-md bg-zinc-100 dark:bg-white/10 text-zinc-700 dark:text-zinc-300 font-bold">
                            V{file.version || '1.0'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3.5 pt-3 border-t border-zinc-100 dark:border-white/5 flex items-center justify-between text-xs">
                      <span className="text-[11px] font-mono text-zinc-400 truncate max-w-[130px]">
                        {file.clientName}
                      </span>
                      
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={onOpenAssets}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                          title="Open preview"
                        >
                          <ExternalLink size={14} />
                        </button>
                        <a
                          href={file.downloadUrl || '#'}
                          target="_blank"
                          rel="noreferrer"
                          download={file.name}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-cyan-600 dark:hover:text-cyan-300 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 transition-colors cursor-pointer"
                          title="Download asset"
                        >
                          <Download size={14} />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

      </div>
    </div>
  );
};
