import React, { useState } from 'react';
import { useRole } from '../../context/RoleContext';
import { ViolaPosition } from '../../types/roles';
import { VIOLA_ROLES_CONFIG } from '../../data/rolesData';
import { 
  X, 
  Search, 
  ShieldCheck, 
  CheckCircle2, 
  ChevronRight, 
  Sparkles, 
  Briefcase, 
  Palette, 
  Video, 
  Feather, 
  Camera, 
  Film, 
  Box, 
  Code, 
  Clapperboard, 
  Zap, 
  UserCheck
} from 'lucide-react';

interface RoleSwitcherModalProps {
  onNavigateToWorkspace?: () => void;
}

export const RoleSwitcherModal: React.FC<RoleSwitcherModalProps> = ({ onNavigateToWorkspace }) => {
  const { 
    currentPosition, 
    switchPosition, 
    isRoleSwitcherOpen, 
    setIsRoleSwitcherOpen, 
    employees 
  } = useRole();

  const [search, setSearch] = useState('');

  if (!isRoleSwitcherOpen) return null;

  const rolesList = Object.values(VIOLA_ROLES_CONFIG);

  const filteredRoles = rolesList.filter((r) =>
    r.title.toLowerCase().includes(search.toLowerCase()) ||
    r.department.toLowerCase().includes(search.toLowerCase()) ||
    r.description.toLowerCase().includes(search.toLowerCase())
  );

  const getPositionIcon = (pos: ViolaPosition) => {
    switch (pos) {
      case 'admin':
        return ShieldCheck;
      case 'agency_manager':
      case 'supervisor':
      case 'team_leader':
      case 'account_manager':
        return Briefcase;
      case 'social_media_manager':
        return Sparkles;
      case 'content_writer':
        return Feather;
      case 'graphic_designer':
        return Palette;
      case 'photographer':
        return Camera;
      case 'videographer':
        return Video;
      case 'video_editor':
        return Film;
      case 'cgi_vfx_artist':
        return Box;
      case 'it_developer':
        return Code;
      case 'production_assistant':
      case 'gaffer':
        return Clapperboard;
      case 'client':
        return UserCheck;
      default:
        return Zap;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-white dark:bg-[var(--ui-color-b067b41243,#0f0f0f)] border border-zinc-200 dark:border-white/10 rounded-[32px] shadow-2xl overflow-hidden select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-zinc-200/80 dark:border-white/10 flex items-center justify-between shrink-0 bg-zinc-50/70 dark:bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[var(--workspace-primary,#f4e8be)] via-amber-300 to-[var(--ui-color-04f61fea99,#e8d99f)] p-[1.5px] shadow-sm shadow-[var(--workspace-primary,#f4e8be)]/30 flex items-center justify-center">
              <div className="w-full h-full rounded-[14px] bg-white dark:bg-[var(--ui-color-3666b5f0c6,#0d0d0d)] flex items-center justify-center">
                <ShieldCheck size={18} className="text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)]" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display font-extrabold text-lg text-zinc-950 dark:text-white" data-ui-copy="copy-c3a3ff5239cc">
                  Viola Workspace Roles & Permissions
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-[var(--workspace-primary,#f4e8be)]/30 border border-[var(--workspace-primary,#f4e8be)]/40 text-amber-900 dark:text-[var(--workspace-primary,#f4e8be)] font-mono text-[10px] font-bold" data-ui-copy="copy-af22524c4ccd">
                  16 Positions
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400" data-ui-copy="copy-829834b0d688">
                Switch positions to view each department's customized workspace, task queues, and permissions.
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsRoleSwitcherOpen(false)}
            className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close" data-ui-aria-label="copy-bf9910403834"
          >
            <X size={18} />
          </button>
        </div>

        {/* Search & Active Info */}
        <div className="px-5 sm:px-6 pt-4 pb-3 border-b border-zinc-100 dark:border-white/5 bg-white dark:bg-[var(--ui-color-b067b41243,#0f0f0f)] shrink-0">
          <div className="relative">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by position, department, or tools..."
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-zinc-100 dark:bg-white/5 border border-zinc-200/80 dark:border-white/10 text-xs text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-[var(--workspace-primary,#f4e8be)]" data-ui-placeholder="copy-1211272673a2"
            />
          </div>
        </div>

        {/* Roles Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredRoles.map((role) => {
            const Icon = getPositionIcon(role.position);
            const isSelected = currentPosition === role.position;
            const employee = employees.find((e) => e.position === role.position);

            return (
              <button
                key={role.position}
                onClick={() => {
                  switchPosition(role.position);
                  if (onNavigateToWorkspace) {
                    onNavigateToWorkspace();
                  }
                }}
                className={`p-4 rounded-2xl border text-left transition-all duration-200 cursor-pointer flex flex-col justify-between group relative overflow-hidden ${
                  isSelected
                    ? 'border-[var(--workspace-primary,#f4e8be)] bg-amber-500/10 dark:bg-[var(--workspace-primary,#f4e8be)]/10 shadow-md ring-1 ring-[var(--workspace-primary,#f4e8be)]'
                    : 'border-zinc-200/80 dark:border-white/10 bg-zinc-50/50 dark:bg-white/[0.02] hover:border-[var(--workspace-primary,#f4e8be)]/50 hover:bg-zinc-100/60 dark:hover:bg-white/[0.04]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isSelected 
                          ? 'bg-[var(--workspace-primary,#f4e8be)] text-zinc-950 font-bold shadow-xs' 
                          : 'bg-zinc-200/60 dark:bg-white/10 text-zinc-700 dark:text-zinc-200 group-hover:bg-[var(--workspace-primary,#f4e8be)]/40 group-hover:text-amber-900 dark:group-hover:text-[var(--workspace-primary,#f4e8be)]'
                      }`}>
                        <Icon size={17} strokeWidth={2.2} />
                      </div>
                      <div>
                        <h4 className="font-display font-bold text-sm text-zinc-950 dark:text-white group-hover:text-amber-800 dark:group-hover:text-[var(--workspace-primary,#f4e8be)] transition-colors">
                          {role.title}
                        </h4>
                        <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                          {role.department}
                        </span>
                      </div>
                    </div>

                    {isSelected ? (
                      <span className="px-2 py-0.5 rounded-full bg-[var(--workspace-primary,#f4e8be)] text-zinc-950 font-mono text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 shadow-xs">
                        <CheckCircle2 size={11} /><span data-ui-copy="copy-418f9dbe35fa">Active
                      </span></span>
                    ) : (
                      <ChevronRight size={15} className="text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
                    )}
                  </div>

                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed mb-3">
                    {role.description}
                  </p>
                </div>

                {/* Footer preview tags */}
                <div className="pt-2 border-t border-zinc-200/60 dark:border-white/5 flex items-center justify-between text-[10px] text-zinc-500 dark:text-zinc-400 font-mono">
                  <span>
                    {employee ? `${employee.displayName}` : `${role.allowedSections.length} sections`}
                  </span>
                  <span className="truncate max-w-[150px]">
                    {role.allowedSections.slice(0, 3).join(', ')}...
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer Info */}
        <div className="p-4 sm:p-5 border-t border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-black/30 flex items-center justify-between text-xs text-zinc-500 shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-mono text-[11px]"><span data-ui-copy="copy-9dad16d39bb3">Active Session: </span>{currentPosition.toUpperCase()}</span>
          </div>
          <span className="font-mono text-[11px] text-zinc-400 hidden sm:inline" data-ui-copy="copy-717459d336bd">
            Role boundary enforcement active · Client portal restrictions enabled
          </span>
        </div>
      </div>
    </div>
  );
};
