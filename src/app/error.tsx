'use client';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <p className="eyebrow">Something went wrong</p>
      <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight">We couldn’t load this page</h1>
      <p className="mt-3 text-muted">The data service may be briefly unavailable. Please try again.</p>
      <button type="button" onClick={reset} className="mt-8 rounded-full bg-fg px-5 py-2.5 text-sm font-semibold text-bg hover:opacity-85">
        Try again
      </button>
    </main>
  );
}
