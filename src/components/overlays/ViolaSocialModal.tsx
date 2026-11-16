import React from 'react';
import { X, Sparkles, Globe, ExternalLink, Instagram, Twitter, Youtube, Linkedin, MapPin } from 'lucide-react';

interface ViolaSocialModalProps {
  onClose: () => void;
}

export const ViolaSocialModal: React.FC<ViolaSocialModalProps> = ({ onClose }) => {
  const socials = [
    {
      name: 'Instagram',
      handle: '@violakrd',
      desc: 'Cinematography reels & behind-the-scenes photography',
      icon: Instagram,
      color: 'var(--ui-color-4c5e97fe12, #E1306C)',
      url: 'https://instagram.com',
    },
    {
      name: 'X (Twitter)',
      handle: '@violakrd',
      desc: 'Technical dispatches, design system updates & notes',
      icon: Twitter,
      color: 'var(--ui-color-3542b94a5d, #888888)',
      url: 'https://twitter.com',
    },
    {
      name: 'YouTube',
      handle: '@viola_agency',
      desc: '4K Commercial masters & brand showcases',
      icon: Youtube,
      color: 'var(--ui-color-7672e1d56e, #FF0000)',
      url: 'https://youtube.com',
    },
    {
      name: 'LinkedIn',
      handle: 'Viola Creative Agency',
      desc: 'Corporate insights & regional architectural publications',
      icon: Linkedin,
      color: 'var(--ui-color-c5457d75e4, #666666)',
      url: 'https://linkedin.com',
    },
  ];

  return (
    <div data-appearance-shell="social" className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] border border-zinc-200 dark:border-zinc-800 rounded-3xl w-full max-w-md max-h-[calc(100dvh-2rem)] p-6 relative overflow-y-auto shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-200 text-zinc-900 dark:text-white transition-colors">
        {/* Glow ambient circles */}
        <div className="absolute -top-16 -right-16 w-48 h-48 bg-amber-500/10 dark:bg-amber-500/15 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-48 h-48 bg-[var(--workspace-primary,#f4e8be)]/10 dark:bg-amber-500/15 rounded-full blur-2xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-[var(--workspace-primary,#f4e8be)] to-amber-500 text-zinc-950 shadow-md font-bold">
              <Sparkles size={18} />
            </div>
            <div>
              <h3 className="font-display font-black text-lg text-zinc-900 dark:text-white" data-ui-copy="copy-242973982f3d">Viola Social Network</h3>
              <p className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400" data-ui-copy="copy-7c8bcbccc8d4">Verified official channels</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Studio Location */}
        <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center gap-3 relative z-10">
          <div className="p-2 rounded-xl bg-[var(--workspace-primary,#f4e8be)]/30 dark:bg-[var(--workspace-primary,#f4e8be)]/20 text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)]">
            <MapPin size={18} />
          </div>
          <div>
            <h4 className="font-bold text-xs text-zinc-900 dark:text-white" data-ui-copy="copy-e63c09b527e4">Viola Studios</h4>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono" data-ui-copy="copy-736b3ab4c3e4">Erbil & Duhok · Kurdistan Region</p>
          </div>
        </div>

        {/* Social channels */}
        <div className="space-y-2.5 relative z-10">
          {socials.map((s) => {
            const Icon = s.icon;
            return (
              <a
                key={s.name}
                href={s.url}
                target="_blank"
                rel="noreferrer"
                className="p-3.5 rounded-2xl bg-zinc-50/70 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 hover:bg-zinc-100/70 dark:hover:bg-zinc-900 flex items-center justify-between gap-3 group transition-all block cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-zinc-200 dark:border-zinc-800"
                    style={{ backgroundColor: `color-mix(in srgb, ${s.color} 8.24%, transparent)`, color: s.color }}
                  >
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <h4 className="font-bold text-xs text-zinc-900 dark:text-white truncate">{s.name}</h4>
                      <span className="min-w-0 break-words font-mono text-[10px] text-zinc-500 font-bold">{s.handle}</span>
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">{s.desc}</p>
                  </div>
                </div>

                <ExternalLink size={14} className="text-zinc-400 dark:text-zinc-500 group-hover:text-amber-600 dark:group-hover:text-[var(--workspace-primary,#f4e8be)] shrink-0 transition-colors" />
              </a>
            );
          })}
        </div>

        <div className="pt-2 text-center relative z-10">
          <span className="font-mono text-[10px] text-zinc-500 uppercase tracking-widest" data-ui-copy="copy-47f1f152a314">
            Viola Creative Agency & Intelligence Labs
          </span>
        </div>
      </div>
    </div>
  );
};
