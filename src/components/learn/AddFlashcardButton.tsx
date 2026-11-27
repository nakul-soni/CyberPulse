'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Layers } from 'lucide-react';

export function AddFlashcardButton({ slug, isOwner, inDeck }: { slug: string; isOwner: boolean; inDeck: boolean }) {
  const [added, setAdded] = useState(inDeck);
  const [error, setError] = useState(false);

  if (!isOwner) {
    return (
      <Link href={`/login?next=/learn/${slug}`} className="chip hover:border-line-strong">
        <Layers className="h-3.5 w-3.5" aria-hidden="true" /> Sign in to add to flashcards
      </Link>
    );
  }

  if (added) {
    return (
      <Link href="/learn/review" className="chip border-accent/40 bg-accent/10 text-fg">
        <Layers className="h-3.5 w-3.5" aria-hidden="true" /> In your flashcards · review
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={async () => {
        setError(false);
        const res = await fetch('/api/me/flashcards', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slugs: [slug] }),
        }).catch(() => null);
        if (res?.ok) setAdded(true);
        else setError(true);
      }}
      className="chip hover:border-line-strong"
    >
      <Layers className="h-3.5 w-3.5" aria-hidden="true" /> {error ? 'Could not add — try again' : 'Add to my flashcards'}
    </button>
  );
}
