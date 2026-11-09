'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import {
  Plus,
  Trash2,
  Brain,
  ShieldCheck,
  LogOut,
  Terminal,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Layers,
  KeyRound,
} from 'lucide-react';

export interface ConversationItem {
  id: string;
  title: string;
  modelId: string;
  createdAt: string;
  updatedAt: string;
}

interface SidebarProps {
  conversations: ConversationItem[];
  currentConversationId?: string;
  user: {
    name?: string | null;
    email?: string | null;
    role?: string;
  };
  onNewChat: () => void;
  onDeleteConversation: (id: string) => void;
}

export function Sidebar({
  conversations,
  currentConversationId,
  user,
  onNewChat,
  onDeleteConversation,
}: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const isSuperAdmin = user.role === 'SUPER_ADMIN';

  return (
    <>
      {/* Mobile toggle button */}
      <div className="md:hidden fixed top-2.5 left-2.5 z-50">
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-1.5 bg-[var(--ui-color-dfb660dae9,#0b0a12)] border border-white/20 text-white shadow-lg font-mono text-xs"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      {/* Backdrop */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/70 z-40"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed md:static inset-y-0 left-0 z-40 w-[min(86vw,16rem)] ${collapsed ? 'md:w-16' : 'md:w-64'} bg-[var(--ui-color-b4c93f999c,#08070d)] border-r border-white/10 flex flex-col transition-[width,transform] duration-200 ease-in-out font-mono ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="p-3 border-b border-white/10 bg-[var(--ui-color-dfb660dae9,#0b0a12)] flex items-center justify-between">
          <Link href="/chat" className="flex items-center gap-2">
            <div className="w-6 h-6 bg-viola-600 border border-viola-400 text-white flex items-center justify-center font-bold text-xs" data-ui-copy="copy-05f18423ad8b">
              V
            </div>
            <div className={collapsed ? 'md:hidden' : ''}>
              <span className="font-bold text-xs tracking-wider text-white block uppercase" data-ui-copy="copy-91d0636490a1">
                VIOLA AI
              </span>
              <span className="text-[9px] text-muted-foreground block" data-ui-copy="copy-49fcc2ca805c">
                AGENCY WORKSPACE
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => {
              onNewChat();
              setMobileOpen(false);
            }}
            className="px-2 py-1 bg-viola-600 hover:bg-viola-500 border border-viola-400 text-white text-[10px] uppercase font-bold flex items-center gap-1 transition"
            title="New Thread" data-ui-title="copy-07b771c7bca6"
          >
            <Plus className="w-3 h-3" />
            <span className={collapsed ? 'md:hidden' : ''} data-ui-copy="copy-8d99e3e6e0fa">NEW</span>
          </button>
        </div>

        <button type="button" onClick={() => setCollapsed((value) => !value)} className="hidden md:flex items-center justify-center gap-2 border-b border-white/5 bg-[var(--ui-color-5053fddbe1,#06050a)] p-2 text-muted-foreground hover:text-white" title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <><PanelLeftClose className="h-4 w-4" /><span className="text-[10px]" data-ui-copy="copy-816c8079ab71">COLLAPSE</span></>}
        </button>

        {/* Navigation Links */}
        <div className="p-2 border-b border-white/5 space-y-1 bg-[var(--ui-color-5053fddbe1,#06050a)] text-xs">
          <Link
            href="/memory"
            className={`w-full flex items-center justify-between p-2 transition ${
              pathname === '/memory'
                ? 'bg-viola-950/60 text-white border-l-2 border-viola-400'
                : 'text-muted-foreground hover:bg-white/[0.03] hover:text-white'
            }`}
          >
            <div className="flex items-center gap-2">
              <Brain className="w-3.5 h-3.5 text-viola-400" />
              <span data-ui-copy="copy-cde29532a166">PERSISTENT MEMORY</span>
            </div>
            <span className="text-[10px] text-muted-foreground" data-ui-copy="copy-8ae87177aeb0">MD</span>
          </Link>

          <Link
            href="/developer"
            className={`w-full flex items-center justify-between p-2 transition ${
              pathname === '/developer'
                ? 'bg-viola-950/60 text-white border-l-2 border-viola-400'
                : 'text-muted-foreground hover:bg-white/[0.03] hover:text-white'
            }`}
          >
            <div className="flex items-center gap-2">
              <KeyRound className="w-3.5 h-3.5 text-viola-400" />
              <span data-ui-copy="copy-3a113863bff5">DEVELOPER ACCESS</span>
            </div>
            <span className="text-[10px] text-muted-foreground" data-ui-copy="copy-fc98000a6df7">API/MCP</span>
          </Link>

          {isSuperAdmin && (
            <Link
              href="/admin/users"
              className={`w-full flex items-center justify-between p-2 transition ${
                pathname.startsWith('/admin')
                  ? 'bg-viola-950/60 text-white border-l-2 border-viola-400'
                  : 'text-muted-foreground hover:bg-white/[0.03] hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-viola-400" />
                <span data-ui-copy="copy-03a13858f45d">SUPER ADMIN</span>
              </div>
              <span className="text-[9px] px-1 bg-viola-900/60 border border-viola-500/40 text-viola-300" data-ui-copy="copy-b849c140477a">
                GOVERN
              </span>
            </Link>
          )}
        </div>

        {/* Conversations History */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          <div className={`px-2 py-1 text-[10px] uppercase tracking-wider text-muted-foreground/70 ${collapsed ? 'md:hidden' : ''}`}><span data-ui-copy="copy-5556ebea7690">// THREADS [</span>{conversations.length}]
          </div>

          {conversations.length === 0 ? (
            <div className="p-4 text-center text-[11px] text-muted-foreground/60" data-ui-copy="copy-ba8a4dd46594">
              No threads yet.
            </div>
          ) : (
            conversations.map((conv) => {
              const isActive = conv.id === currentConversationId;
              return (
                <div
                  key={conv.id}
                  className={`group relative flex items-center justify-between px-2 py-1.5 transition text-xs ${
                    isActive
                      ? 'bg-[var(--ui-color-df10124e3b,#13111e)] border-l-2 border-viola-400 text-white'
                      : 'text-muted-foreground hover:bg-white/[0.03] hover:text-white'
                  }`}
                >
                  <Link
                    href={`/chat/${conv.id}`}
                    onClick={() => setMobileOpen(false)}
                    className={`flex-1 min-w-0 pr-2 truncate text-[11px] ${collapsed ? 'md:hidden' : ''}`}
                  >
                    {conv.title || <span data-ui-copy="copy-8f1d4dd637db">{"Untitled Thread"}</span>}
                  </Link>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onDeleteConversation(conv.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-red-400 transition"
                    title="Delete Thread" data-ui-title="copy-b2f2324f20c2"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* User Footer */}
        <div className="p-2.5 border-t border-white/10 bg-[var(--ui-color-5053fddbe1,#06050a)] flex items-center justify-between text-xs">
          <div className={`min-w-0 flex-1 pr-2 ${collapsed ? 'md:hidden' : ''}`}>
            <div className="font-semibold text-white truncate text-[11px]">
              {user.name || user.email?.split('@')[0]}
            </div>
            <div className="text-[10px] text-muted-foreground truncate font-mono flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 ${isSuperAdmin ? 'bg-viola-400' : 'bg-emerald-400'}`} />
              <span>{user.role || <span data-ui-copy="copy-7e63b0b97470">{"STAFF"}</span>}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => signOut({ callbackUrl: '/login' })}
            className="p-1.5 border border-white/10 hover:border-red-500/50 text-muted-foreground hover:text-red-400 transition"
            title="Sign Out" data-ui-title="copy-830cde7426f2"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    </>
  );
}
