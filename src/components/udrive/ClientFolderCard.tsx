import React, { useState } from 'react';
import { ViolaClient } from '../../types';
import { MoreVertical, FolderOpen, Info, UploadCloud } from 'lucide-react';

interface ClientFolderCardProps {
  client: ViolaClient;
  isSelected?: boolean;
  onSelect?: () => void;
  onOpen?: () => void;
  onOpenInfo?: () => void;
  onUpload?: () => void;
  fileCount?: number;
}

export const ClientFolderCard: React.FC<ClientFolderCardProps> = ({
  client,
  isSelected = false,
  onSelect,
  onOpen,
  onOpenInfo,
  onUpload,
  fileCount,
}) => {
  const [showMenu, setShowMenu] = useState(false);

  const handleCardClick = () => {
    if (onOpen) {
      onOpen();
    } else if (onSelect) {
      onSelect();
    }
  };

  // Determine post & reel text
  const postReelText = client.package?.summary || '4 Designs · 2 Reels';
  const displayAssetsCount = fileCount ?? client.metrics?.assetsCount ?? 4;
  const packageMonth = client.package?.month || 'September Package';

  return (
    <div
      id={`folder-card-${client.id}`}
      className="relative group select-none flex flex-col items-center"
    >
      {/* Minimal folder silhouette with a shallow tab and a responsive landscape ratio. */}
      <div
        onClick={handleCardClick}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            handleCardClick();
          }
        }}
        role="button"
        tabIndex={0}
        aria-label={`Open ${client.name} client folder`}
        className="relative w-full aspect-[10/7] cursor-pointer transition-transform duration-200 hover:-translate-y-1 drop-shadow-sm group-hover:drop-shadow-md"
      >
        {/* SVG Folder Silhouette */}
        <svg
          viewBox="0 0 320 224"
          className="w-full h-full block"
        >
          <path
            d="M 20 58 C 20 47 30 37 42 37 L 112 37 L 136 58 L 278 58 C 290 58 300 67 300 78 L 300 199 C 300 211 290 220 278 220 L 42 220 C 30 220 20 211 20 199 Z"
            className={
              isSelected
                ? 'fill-[var(--ui-color-38078b1381,#8a8a8a)] stroke-[var(--ui-color-97b1caaa7b,#a9a9a9)] stroke-[1.2]'
                : 'fill-[var(--ui-color-698eb89163,#171717)] dark:fill-[var(--ui-color-698eb89163,#171717)] stroke-[var(--ui-color-488676966d,#2e2e2e)] dark:stroke-[var(--ui-color-488676966d,#2e2e2e)] stroke-[1.2] group-hover:stroke-violet-500/60 transition-colors'
            }
          />
        </svg>

        {/* Interior Folder Content */}
        <div className="absolute inset-0 pointer-events-none">
          {/* Top-Left Tab: Client Logo */}
          <div className="absolute top-3 left-3 sm:top-4 sm:left-4 pointer-events-auto">
            <div
              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full p-0.5 flex items-center justify-center overflow-hidden border-2 shadow-sm transition-transform group-hover:scale-105 ${
                isSelected
                  ? 'bg-white/20 border-white'
                  : 'bg-zinc-900 border-zinc-700'
              }`}
              style={{
                borderColor: isSelected
                  ? '#FFFFFF'
                  : client.color || client.brandColor || '#F59E0B',
              }}
            >
              <img
                src={client.avatar || client.logo}
                alt={client.name}
                className="w-full h-full object-cover rounded-full"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  // Fallback to text initials if image fails
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
              <span className="hidden font-display font-black text-xs text-white">
                {client.name.substring(0, 2).toUpperCase()}
              </span>
            </div>
          </div>

          {/* Top-Right Shoulder: Three-dots Action Menu */}
          <div className="absolute top-3 right-3 sm:top-4 sm:right-4 pointer-events-auto">
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowMenu((prev) => !prev);
                }}
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Folder Options" data-ui-title="copy-a5b66dfb99d0"
              >
                <MoreVertical size={16} />
              </button>

              {/* Dropdown Menu */}
              {showMenu && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-full mt-1 w-44 py-1.5 bg-[var(--ui-color-574640308d,#202020)] border border-white/10 rounded-xl shadow-xl z-30 text-xs text-zinc-200 backdrop-blur-md animate-in fade-in zoom-in-95 duration-150"
                >
                  <button
                    onClick={() => {
                      setShowMenu(false);
                      onOpen?.();
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                  >
                    <FolderOpen size={14} className="text-violet-400" />
                    <span data-ui-copy="copy-f8e7bbb96192">Open Folder</span>
                  </button>
                  {onOpenInfo && (
                    <button
                      onClick={() => {
                        setShowMenu(false);
                        onOpenInfo();
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                    >
                      <Info size={14} className="text-cyan-400" />
                      <span data-ui-copy="copy-7a6060b77bbd">Client Details</span>
                    </button>
                  )}
                  {onUpload && (
                    <button
                      onClick={() => {
                        setShowMenu(false);
                        onUpload();
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                    >
                      <UploadCloud size={14} className="text-emerald-400" />
                      <span data-ui-copy="copy-d808cfaee3f6">Upload Assets</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Area: Client Name, (Post and Reel), and Package status */}
          <div className="absolute top-[58%] left-[14%] right-[14%] -translate-y-1/2 pointer-events-none">
            {/* 1. Client Name in bold uppercase */}
            <h3
              className={`font-display font-black text-xs sm:text-[13px] tracking-tight uppercase line-clamp-1 ${
                isSelected ? 'text-white' : 'text-white'
              }`}
            >
              {client.name}
            </h3>

            {/* 2. Client (Post and Reel) */}
            <p
              className={`text-[11px] sm:text-xs font-semibold mt-1 line-clamp-1 ${
                isSelected ? 'text-purple-100' : 'text-zinc-300'
              }`}
            >
              {postReelText}
            </p>

            {/* 3. Package & Asset counts */}
            <div className="flex min-w-0 items-center justify-between gap-1 mt-1 text-[9px] sm:text-[10px] font-mono">
              <span
                className={`min-w-0 flex-1 truncate ${
                  isSelected ? 'text-purple-200' : 'text-zinc-400 dark:text-zinc-500'
                }`}
              >
                {packageMonth}
              </span>
              <span
                className={`max-w-[48%] shrink truncate text-right ${
                  isSelected ? 'text-purple-200' : 'text-zinc-400 dark:text-zinc-500'
                }`}
              >
                {displayAssetsCount}<span data-ui-copy="copy-ae7940ac5a44">assets
              </span></span>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
};

