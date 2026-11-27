'use client';

import { useRouter } from 'next/navigation';

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await fetch('/api/auth/logout', { method: 'POST' });
        router.push('/');
        router.refresh();
      }}
      className="rounded-full border border-line px-3 py-1.5 text-sm text-muted hover:border-line-strong hover:text-fg"
    >
      Sign out
    </button>
  );
}
