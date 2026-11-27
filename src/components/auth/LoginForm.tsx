'use client';

import { useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock } from 'lucide-react';

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const next = (() => {
    const value = params.get('next') ?? '/me';
    return value.startsWith('/') && !value.startsWith('//') ? value : '/me';
  })();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? 'Sign-in failed');
      }
      router.push(next);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex max-w-sm flex-col px-4 py-20">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-fg text-bg">
        <Lock className="h-5 w-5" />
      </div>
      <h1 className="mt-5 font-display text-3xl font-extrabold tracking-tight">Sign in</h1>
      <p className="mt-2 text-sm text-muted">Your reading history, bookmarks and notes are private to you.</p>
      <form onSubmit={submit} className="mt-8 space-y-3">
        <label htmlFor="password" className="block text-sm font-medium">Password</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-fg focus:border-accent focus:outline-none"
          required
        />
        {error && <p className="text-sm text-sev-critical" role="alert">{error}</p>}
        <button type="submit" disabled={busy || !password} className="h-11 w-full rounded-xl bg-fg font-semibold text-bg hover:opacity-85 disabled:opacity-50">
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}
