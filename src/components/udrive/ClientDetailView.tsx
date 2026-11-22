import React, { useState } from 'react';
import { ViolaClient, ClientFile } from '../../types';
import { 
  ArrowLeft, 
  Search, 
  Upload, 
  Info, 
  FileText, 
  Folder, 
  Type, 
  Palette, 
  Layers, 
  ExternalLink,
  ChevronRight,
  Users,
  MoreVertical,
  Check
} from 'lucide-react';

interface ClientDetailViewProps {
  client: ViolaClient;
  files: ClientFile[];
  onBack: () => void;
  onOpenFolder: (folderName: string) => void;
  onOpenInfo: () => void;
  onOpenBrief: () => void;
  onOpenUpload: (folder?: string) => void;
}

interface SubfolderDefinition {
  name: string;
  sub: string;
  icon: React.ElementType;
  color: string;
}

const CLIENT_SUBFOLDERS: SubfolderDefinition[] = [
  { name: 'Brief', sub: 'Strategy & Directives', icon: FileText, color: '#a9a9a9' },
  { name: 'Logos', sub: 'Vectors & Marks', icon: Layers, color: '#EC4899' },
  { name: 'Fonts', sub: 'Typography & Glyphs', icon: Type, color: '#989898' },
  { name: 'Brand Assets', sub: 'Colors & Guidelines', icon: Palette, color: '#F59E0B' },
];

export const ClientDetailView: React.FC<ClientDetailViewProps> = ({
  client,
  files,
  onBack,
  onOpenFolder,
  onOpenInfo,
  onOpenBrief,
  onOpenUpload,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubfolder, setSelectedSubfolder] = useState<string | null>(null);

  // Client files
  const clientFiles = files.filter(
    (f) => f.clientId === client.id || f.clientName === client.name
  );

  const filteredSubfolders = CLIENT_SUBFOLDERS.filter(
    (folder) =>
      folder.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      folder.sub.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full bg-zinc-50 dark:bg-[var(--ui-color-0345b83006,#0A0A0B)] overflow-y-auto pb-24 text-zinc-900 dark:text-white">
      {/* Sticky Header Bar */}
      <div className="sticky top-0 z-20 bg-white/90 dark:bg-[var(--ui-color-0345b83006,#0A0A0B)]/90 backdrop-blur-md border-b border-zinc-200/80 dark:border-white/10 px-4 sm:px-8 py-3.5 sm:py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          {/* Left: Back button & Breadcrumbs */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={onBack}
              className="p-2 -ml-1 rounded-xl text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              aria-label="Back to client folders" data-ui-aria-label="copy-755d780f34ee"
            >
              <ArrowLeft size={18} />
            </button>

            <div className="flex items-center gap-1.5 text-xs text-zinc-400 dark:text-zinc-500 font-medium truncate">
              <span className="hidden sm:inline" data-ui-copy="copy-26bfa0ce31dd">UDrive</span>
              <span className="hidden sm:inline" data-ui-copy="copy-624e1887117b">›</span>
              <button
                onClick={onBack}
                className="hover:text-violet-600 dark:hover:text-violet-400"
               data-ui-copy="copy-bafc525bc608">
                Clients
              </button>
              <span data-ui-copy="copy-624e1887117b">›</span>
              <span className="font-bold text-zinc-900 dark:text-white truncate">
                {client.name}
              </span>
            </div>
          </div>

          {/* Right: Quick actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenInfo}
              className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-800/80 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 transition-colors flex items-center gap-1.5"
            >
              <Info size={14} className="text-violet-500" />
              <span className="hidden sm:inline" data-ui-copy="copy-46ab84df5ded">Client Info</span>
            </button>

            <button
              onClick={onOpenBrief}
              className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-800/80 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 transition-colors flex items-center gap-1.5"
            >
              <FileText size={14} className="text-violet-500" />
              <span className="hidden sm:inline" data-ui-copy="copy-d411df308bd8">Brand Brief</span>
            </button>

            <button
              onClick={() => onOpenUpload()}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-violet-600 hover:bg-violet-700 text-white shadow-md shadow-violet-600/20 transition-all flex items-center gap-1.5"
            >
              <Upload size={14} />
              <span data-ui-copy="copy-beb15daf6200">Upload</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-7 w-full">
        {/* Top Client Overview Card */}
        <div className="p-5 sm:p-7 rounded-3xl border border-zinc-200/90 dark:border-white/10 bg-white dark:bg-[var(--ui-color-de8e4a8dd4,#161616)] shadow-sm relative overflow-hidden">
          {/* Subtle ambient accent flare */}
          <div 
            className="absolute -right-20 -top-20 w-64 h-64 rounded-full blur-3xl opacity-20 pointer-events-none"
            style={{ backgroundColor: client.color || '#949494' }}
          />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            {/* Client Identity */}
            <div className="flex items-center gap-4 sm:gap-5">
              <div
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl p-1 border-2 shadow-md flex items-center justify-center overflow-hidden bg-white dark:bg-zinc-900 shrink-0"
                style={{ borderColor: client.color || '#949494' }}
              >
                {client.logo ? (
                  <img
                    src={client.logo}
                    alt={client.name}
                    className="w-full h-full object-cover rounded-xl"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="font-display font-black text-xl text-zinc-800 dark:text-white">
                    {client.name.substring(0, 2).toUpperCase()}
                  </span>
                )}
              </div>

              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="font-display font-black text-xl sm:text-2xl text-zinc-950 dark:text-white tracking-tight">
                    {client.name}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-violet-500/10 text-violet-600 dark:text-violet-400 border border-violet-500/20" data-ui-copy="copy-cee20dc7848e">
                    Retainer
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {client.industry} · {client.location || <span data-ui-copy="copy-ae560d6648f9">{"Erbil, Kurdistan Region"}</span>}
                </p>

                {/* Team Avatars */}
                {client.assignedTeam && client.assignedTeam.length > 0 && (
                  <div className="flex items-center gap-2 mt-2.5">
                    <span className="text-[10px] font-mono text-zinc-400 font-bold uppercase" data-ui-copy="copy-b5639118ac94">
                      Creative Team:
                    </span>
                    <div className="flex -space-x-1.5">
                      {client.assignedTeam.map((m, idx) => (
                        <img
                          key={idx}
                          src={m.avatar}
                          alt={m.name}
                          title={`${m.name} (${m.role})`}
                          className="w-6 h-6 rounded-full object-cover border-2 border-white dark:border-[var(--ui-color-de8e4a8dd4,#161616)]"
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Package Summary Box */}
            <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/10 md:min-w-[280px]">
              <div className="flex items-center justify-between text-[11px] font-mono font-bold text-zinc-500 mb-1">
                <span data-ui-copy="copy-16653e2610e8">PACKAGE STATUS</span>
                <span className="text-violet-600 dark:text-violet-400">
                  {client.package?.month || <span data-ui-copy="copy-62ab78b5abf3">{"September 2026"}</span>}
                </span>
              </div>
              <h4 className="font-display font-black text-sm text-zinc-950 dark:text-white">
                {client.package?.summary || <span data-ui-copy="copy-841d7b23f03f">{"4 Designs · 2 Reels"}</span>}
              </h4>

              {/* Progress bar */}
              <div className="mt-2.5 space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-zinc-400">
                  <span data-ui-copy="copy-2159a7a119a3">Deliverables</span>
                  <span className="font-bold text-zinc-900 dark:text-white">
                    {client.package?.progressPercent || 75}<span data-ui-copy="copy-c08bbc24e63d">% Ready
                  </span></span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-violet-500 to-purple-600 rounded-full"
                    style={{ width: `${client.package?.progressPercent || 75}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section Heading & Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <div>
            <h2 className="font-display font-black text-xl text-zinc-950 dark:text-white" data-ui-copy="copy-fe020e7a345b">
              Client Assets & Subfolders
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5" data-ui-copy="copy-1b8c1577ecb2">
              Organized repository for brand assets, production deliverables, and legal master files
            </p>
          </div>

          {/* Subfolder Search */}
          <div className="relative max-w-xs w-full">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search folders..."
              className="w-full pl-9 pr-4 py-1.5 rounded-full border border-zinc-200 dark:border-white/10 bg-white dark:bg-[var(--ui-color-de8e4a8dd4,#161616)] text-xs text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-violet-500/40" data-ui-placeholder="copy-27a85f23b58f"
            />
          </div>
        </div>

        {/* 2-Column Folder Grid (Strictly 2 per line, matching reference) */}
        <div className="max-w-3xl mx-auto w-full">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
            {filteredSubfolders.map((folder) => {
              const Icon = folder.icon;
              const folderFilesCount = clientFiles.filter(
                (f) => f.folder === folder.name
              ).length;
              const isSelected = selectedSubfolder === folder.name;

              return (
                <div
                  key={folder.name}
                  id={`subfolder-card-${folder.name.toLowerCase().replace(/\s+/g, '-')}`}
                  onClick={() => {
                    setSelectedSubfolder(folder.name);
                    onOpenFolder(folder.name);
                  }}
                  className="relative group cursor-pointer select-none transition-transform duration-200 hover:-translate-y-1 flex flex-col items-center"
                >
                  {/* Responsive folder silhouette with a matching SVG ratio to prevent distortion. */}
                  <div className="relative w-full aspect-[10/7] filter drop-shadow-sm group-hover:drop-shadow-md transition-all">
                    <svg
                      viewBox="0 0 320 224"
                      className="w-full h-full block"
                    >
                      <path
                        d="M 18 54 C 18 42 27 32 40 32 L 108 32 C 117 32 123 36 129 43 L 140 55 C 144 60 149 62 156 62 L 280 62 C 293 62 302 71 302 84 L 302 188 C 302 201 293 210 280 210 L 40 210 C 27 210 18 201 18 188 Z"
                        className={
                          isSelected
                            ? 'fill-[var(--ui-color-38078b1381,#8a8a8a)] stroke-[var(--ui-color-97b1caaa7b,#a9a9a9)] stroke-[1.2]'
                            : 'fill-[var(--ui-color-698eb89163,#171717)] dark:fill-[var(--ui-color-698eb89163,#171717)] stroke-[var(--ui-color-488676966d,#2e2e2e)] dark:stroke-[var(--ui-color-488676966d,#2e2e2e)] stroke-[1.2] group-hover:stroke-violet-500/60 transition-colors'
                        }
                      />
                    </svg>

                    {/* Interior Content */}
                    <div className="absolute inset-0 pointer-events-none">
                      {/* Top-Left Tab: Category Icon */}
                      <div className="absolute top-[17%] left-[9%] pointer-events-auto">
                        <div
                          className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl p-1.5 flex items-center justify-center shadow-sm border transition-transform group-hover:scale-105 ${
                            isSelected
                              ? 'bg-white/20 text-white border-white/30'
                              : 'bg-violet-500/15 dark:bg-violet-500/15 text-violet-400 border-violet-500/30'
                          }`}
                        >
                          <Icon size={16} />
                        </div>
                      </div>

                      {/* Top-Right Shoulder: File Count Badge */}
                      <div className="absolute top-[31%] right-[8%] pointer-events-auto">
                        <span
                          className={`text-[9px] sm:text-[10px] font-mono px-2 py-0.5 rounded-full font-bold border ${
                            isSelected
                              ? 'bg-white/20 text-white border-white/30'
                              : 'bg-white/10 text-zinc-300 border-white/10'
                          }`}
                        >
                          {folderFilesCount}<span data-ui-copy="copy-b6e033c2dd18">files
                        </span></span>
                      </div>

                      {/* Bottom Row: Folder Name, Description & Client Cloud Link */}
                      <div className="absolute top-[63%] left-[10%] right-[10%] -translate-y-1/2 pointer-events-auto text-center">
                        <h3
                          className={`font-display font-black text-xs sm:text-sm tracking-tight uppercase line-clamp-1 ${
                            isSelected ? 'text-white' : 'text-white'
                          }`}
                        >
                          {folder.name}
                        </h3>

                        <p
                          className={`text-[10px] sm:text-[11px] font-medium mt-0.5 line-clamp-1 ${
                            isSelected ? 'text-purple-100' : 'text-zinc-400'
                          }`}
                        >
                          {folder.sub}
                        </p>

                        <div className="flex items-center justify-end mt-1 text-[9px] sm:text-[10px] font-mono">
                          <ChevronRight
                            size={12}
                            className={
                              isSelected ? 'text-white' : 'text-violet-500'
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
