import { getAuthenticatedUser } from '@/lib/auth-user';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Terminal, MessageSquare, ShieldCheck } from 'lucide-react';
import { AdminNav } from '@/components/admin/AdminNav';
import { ensureClientSchema } from '@/lib/ensure-client-schema';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthenticatedUser();

  if (!user || user.status !== 'APPROVED' || user.role !== 'SUPER_ADMIN') {
    redirect('/chat');
  }

  await ensureClientSchema();

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[var(--ui-color-99caaa3535,#07060a)]">
      {/* Admin Sidebar */}
      <aside className="w-14 lg:w-64 bg-[var(--ui-color-b4c93f999c,#08070d)] border-r border-white/10 flex flex-col flex-shrink-0 font-mono">
        {/* Brand */}
        <div className="p-3 border-b border-white/10 bg-[var(--ui-color-dfb660dae9,#0b0a12)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-viola-600 border border-viola-400 text-white flex items-center justify-center font-bold text-xs">
              V
            </div>
            <div>
              <span className="font-bold text-xs tracking-wider text-white block uppercase">
                VIOLA ADMIN
              </span>
              <span className="text-[9px] text-viola-400 block font-bold">
                SUPER_ADMIN ACCESS
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          <AdminNav />
        </div>

        {/* Back to Chat button */}
        <div className="p-2.5 border-t border-white/10 bg-[var(--ui-color-5053fddbe1,#06050a)]">
          <Link
            href="/chat"
            title="Chat workspace"
            aria-label="Chat workspace"
            className="flex items-center justify-between p-2 border border-white/10 hover:border-viola-500/50 text-xs text-muted-foreground hover:text-white transition"
          >
            <div className="flex items-center gap-2">
              <MessageSquare className="w-3.5 h-3.5 text-viola-400" />
              <span className="hidden lg:inline">CHAT WORKSPACE</span>
            </div>
            <span className="hidden text-[10px] text-muted-foreground lg:inline">↵</span>
          </Link>
        </div>
      </aside>

      {/* Main View Area */}
      <main className="flex-1 flex flex-col h-full overflow-hidden min-w-0 bg-[var(--ui-color-99caaa3535,#07060a)]">
        {children}
      </main>
    </div>
  );
}
