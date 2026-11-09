'use client';

import { useState, Suspense } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Lock, Mail, AlertCircle, Loader2, Terminal } from 'lucide-react';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl') || '/chat';
  const urlError = searchParams.get('error');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(urlError === 'suspended' ? 'Account suspended by administrator.' : '');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await signIn('credentials', {
        email,
        password,
        redirect: false,
      });

      if (res?.error) {
        setError('Invalid credentials. Please verify your email and password.');
        setLoading(false);
        return;
      }

      router.push(callbackUrl);
      router.refresh();
    } catch (err: any) {
      setError(err.message || 'Authentication failed.');
      setLoading(false);
    }
  };

  return (
    <div className="bg-[var(--ui-color-dfb660dae9,#0b0a12)] border border-white/15 p-6 shadow-2xl font-mono">
      {error && (
        <div className="mb-4 p-3 bg-red-950/40 border border-red-500/50 flex items-start gap-2.5 text-xs text-red-300">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-400 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5">
            // WORK_EMAIL
          </label>
          <div className="relative">
            <Mail className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@viola.ai"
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
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full pl-9 pr-3 py-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-white placeholder-muted-foreground/40 text-xs focus:outline-none focus:border-viola-500 transition"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full mt-2 py-2 px-4 bg-viola-600 hover:bg-viola-500 border border-viola-400 text-white font-bold text-xs uppercase tracking-wider disabled:opacity-50 transition flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>AUTHENTICATING...</span>
            </>
          ) : (
            <>
              <span>AUTHENTICATE</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </form>

      <div className="mt-4 pt-4 border-t border-white/10 text-center text-[11px] text-muted-foreground">
        Need access?{' '}
        <Link href="/signup" className="text-viola-400 hover:underline font-bold">
          Register Staff Account
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--ui-color-400d8f2f35,#050408)] bg-tech-grid">
      <div className="w-full max-w-sm">
        {/* Brand Header */}
        <div className="text-center mb-6 font-mono">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-[var(--ui-color-b54d411bf2,#0e0d16)] border border-white/15 text-xs text-white mb-3">
            <Terminal className="w-3.5 h-3.5 text-viola-400" />
            <span>VIOLA AI // SYSTEM LOGIN</span>
          </div>
          <h1 className="text-xl font-bold uppercase tracking-tight text-white font-sans">
            Viola AI Platform
          </h1>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Self-hosted AI Workspace & Adaptive Memory
          </p>
        </div>

        <Suspense fallback={<div className="text-center p-8 text-xs font-mono text-muted-foreground">LOADING...</div>}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
