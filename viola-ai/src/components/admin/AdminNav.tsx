'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Users, Cpu, Brain, BarChart3, Settings, FolderKanban } from 'lucide-react';

const NAV_ITEMS = [
  { href: '/admin/users', label: 'USERS & MODEL GRANTS', icon: Users },
  { href: '/admin/models', label: '9ROUTER MODEL SYNC', icon: Cpu },
  { href: '/admin/memory', label: 'GLOBAL MEMORY BROWSER', icon: Brain },
  { href: '/admin/clients', label: 'CLIENT FOLDERS', icon: FolderKanban },
  { href: '/admin/usage', label: 'TOKEN METRICS & SPEND', icon: BarChart3 },
  { href: '/admin/settings', label: 'API KEYS & ENCRYPTION', icon: Settings },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <div className="space-y-1 font-mono">
        <div className="hidden px-2 py-1 text-[10px] font-bold text-muted-foreground uppercase tracking-wider lg:block" data-ui-copy="copy-6616fe1172bc">
        // GOVERNANCE
      </div>

      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = pathname === item.href || (item.href !== '/admin/users' && pathname?.startsWith(item.href));

        return (
          <Link
            key={item.href}
            href={item.href}
            title={item.label}
            aria-label={item.label}
            className={`flex items-center gap-2.5 px-3 py-2 text-xs transition ${
              isActive
                ? 'bg-viola-950/60 text-white font-bold border-l-2 border-viola-400'
                : 'text-muted-foreground hover:text-white hover:bg-white/[0.03]'
            }`}
          >
            <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-viola-400' : 'text-muted-foreground'}`} />
            <span className="hidden text-[11px] tracking-tight lg:block">{item.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
