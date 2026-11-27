import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight">This story isn’t here</h1>
      <p className="mt-3 text-muted">It may have been removed, or the link is mistyped.</p>
      <Link href="/" className="mt-8 rounded-full bg-fg px-5 py-2.5 text-sm font-semibold text-bg hover:opacity-85">
        Back to today’s briefing
      </Link>
    </main>
  );
}
