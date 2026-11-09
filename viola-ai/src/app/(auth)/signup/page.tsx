'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Lock, Mail, User, AlertCircle, CheckCircle2, Loader2, Terminal } from 'lucide-react';

export default function SignupPage() {
  const router = useRouter();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName, email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Registration failed.');
      }

      setSuccess(data.message);
      setLoading(false);

      setTimeout(() => {
        if (data.isFirstUser) {
          router.push('/login');
        } else {
          router.push('/pending-approval');
        }
      }, 1500);
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--ui-color-400d8f2f35,#050408)] bg-tech-grid">
      <div className="w-full max-w-sm">
        {/* Brand Header */}
        <div className="text-center mb-6 font-mono">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-[var(--ui-color-b54d411bf2,#0e0d16)] border border-white/15 text-xs text-white mb-3">
            <Terminal className="w-3.5 h-3.5 text-viola-400" />
            <span>VIOLA AI // REGISTRATION</span>
          </div>
          <h1 className="text-xl font-bold uppercase tracking-tight text-white font-sans">
            Create Account
          </h1>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Internal Agency Access & Workspace
          </p>
        </div>

        <div className="bg-[var(--ui-color-dfb660dae9,#0b0a12)] border border-white/15 p-6 shadow-2xl font-mono">
          {error && (
            <div className="mb-4 p-3 bg-red-950/40 border border-red-500/50 flex items-start gap-2.5 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-4 p-3 bg-emerald-950/40 border border-emerald-500/50 flex items-start gap-2.5 text-xs text-emerald-300">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-400 mt-0.5" />
              <span>{success} Redirecting...</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5">
                // FULL_NAME
              </label>
              <div className="relative">
                <User className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Jane Doe"
                  className="w-full pl-9 pr-3 py-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-white placeholder-muted-foreground/40 text-xs focus:outline-none focus:border-viola-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5">
                // WORK_EMAIL
              </label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jane@agency.com"
                  className="w-full pl-9 pr-3 py-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-white placeholder-muted-foreground/40 text-xs focus:outline-none focus:border-viola-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5">
                // PASSWORD
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-9 pr-3 py-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-white placeholder-muted-foreground/40 text-xs focus:outline-none focus:border-viola-500 transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || Boolean(success)}
              className="w-full mt-3 py-2 px-4 bg-viola-600 hover:bg-viola-500 border border-viola-400 text-white font-bold text-xs uppercase tracking-wider disabled:opacity-50 transition flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>CREATING ACCOUNT...</span>
                </>
              ) : (
                <>
                  <span>REGISTER</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>

          <div className="mt-4 pt-4 border-t border-white/10 text-center text-[11px] text-muted-foreground">
            Already registered?{' '}
            <Link href="/login" className="text-viola-400 hover:underline font-bold">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
