'use client';

import Link from 'next/link';
import { Clock, ShieldAlert, LogOut, Terminal, ArrowRight } from 'lucide-react';
import { signOut } from 'next-auth/react';

export default function PendingApprovalPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--ui-color-400d8f2f35,#050408)] bg-tech-grid font-mono">
      <div className="w-full max-w-md bg-[var(--ui-color-dfb660dae9,#0b0a12)] border border-white/15 p-6 shadow-2xl">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-[var(--ui-color-b54d411bf2,#0e0d16)] border border-white/15 text-xs text-white mb-4">
          <Terminal className="w-3.5 h-3.5 text-viola-400" />
          <span>VIOLA AI // ACCOUNT STATUS</span>
        </div>

        <div className="p-3 bg-amber-950/30 border border-amber-500/40 text-amber-300 text-xs mb-4 flex items-start gap-3">
          <Clock className="w-4 h-4 flex-shrink-0 text-amber-400 mt-0.5" />
          <div>
            <div className="font-bold mb-1">// REGISTRATION_PENDING_APPROVAL</div>
            <div className="text-[11px] leading-relaxed opacity-90">
              Your staff account has been submitted and is currently awaiting Super Admin review and model grants.
            </div>
          </div>
        </div>

        <div className="text-xs text-muted-foreground space-y-2 mb-6">
          <p>
            Once approved by the agency administrator, you will receive model assignments (such as Fast Writer, High Intelligence) and access to your persistent memory workspace.
          </p>
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-white/10 text-xs">
          <Link
            href="/login"
            className="text-viola-400 hover:text-viola-300 font-bold flex items-center gap-1"
          >
            <span>Return to Login</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>

          <button
            type="button"
            onClick={() => signOut({ callbackUrl: '/login' })}
            className="px-3 py-1.5 border border-white/10 hover:border-white/30 text-white transition flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
