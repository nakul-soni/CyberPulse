'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Lightbulb, PartyPopper } from 'lucide-react';
import { describeInterval, GRADES, schedule, type CardState, type Grade } from '@/lib/spaced-repetition';

export interface ReviewCard extends CardState {
  slug: string;
  term: string;
  category: string;
  short: string;
  detail: string;
  analogy: string | null;
  example: string | null;
}

const GRADE_LABEL: Record<Grade, string> = { again: 'Again', hard: 'Hard', good: 'Good', easy: 'Easy' };
const GRADE_HINT: Record<Grade, string> = {
  again: 'I didn’t remember',
  hard: 'Remembered with effort',
  good: 'Remembered',
  easy: 'Knew it instantly',
};

export function ReviewSession({ cards }: { cards: ReviewCard[] }) {
  const [queue, setQueue] = useState(cards);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const card = queue[0];

  if (!card) {
    return (
      <div className="card flex flex-col items-center px-6 py-14 text-center">
        <PartyPopper className="h-10 w-10 text-accent" aria-hidden="true" />
        <h2 className="mt-4 font-display text-2xl font-bold">{done > 0 ? `Done — ${done} card${done === 1 ? '' : 's'} reviewed` : 'Nothing due right now'}</h2>
        <p className="mt-2 max-w-md text-muted">Cards come back just before you’re likely to forget them. Read new stories to add more concepts.</p>
        <div className="mt-6 flex gap-3">
          <Link href="/learn" className="rounded-full bg-fg px-4 py-2 text-sm font-semibold text-bg hover:opacity-85">Back to Learn</Link>
          <Link href="/#feed" className="rounded-full border border-line px-4 py-2 text-sm font-medium hover:border-line-strong">Read stories</Link>
        </div>
      </div>
    );
  }

  const grade = async (g: Grade) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/me/flashcards/${card.slug}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ grade: g }),
      });
      if (!res.ok) throw new Error(res.status === 401 ? 'Session expired — sign in again.' : 'Could not save this review.');
      const next = schedule(card, g);
      setQueue((q) => (g === 'again' ? [...q.slice(1), { ...card, ...next }] : q.slice(1)));
      if (g !== 'again') setDone((d) => d + 1);
      setRevealed(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not save this review.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-3 text-xs text-subtle">
        <span>{card.category}</span>
        <span className="tabular">{queue.length} left · {done} done</span>
      </div>
      <div className="px-5 py-10 text-center sm:px-10">
        <p className="eyebrow">What does this mean?</p>
        <h2 className="mt-3 font-display text-4xl font-extrabold tracking-tight">{card.term}</h2>
        {!revealed ? (
          <button type="button" onClick={() => setRevealed(true)} className="mt-8 rounded-full bg-fg px-6 py-2.5 text-sm font-semibold text-bg hover:opacity-85">
            Show answer
          </button>
        ) : (
          <div className="mx-auto mt-6 max-w-xl space-y-4 text-left">
            <p className="text-lg leading-relaxed">{card.short}</p>
            {card.analogy && (
              <p className="flex gap-2 rounded-xl bg-accent/10 p-3 text-sm">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                {card.analogy}
              </p>
            )}
            <p className="text-sm text-muted">{card.detail}</p>
            {card.example && <p className="text-xs italic text-subtle">In the news: “{card.example}”</p>}
            <Link href={`/learn/${card.slug}`} className="inline-block text-xs font-semibold text-accent hover:underline">Open the full lesson</Link>
          </div>
        )}
      </div>
      {revealed && (
        <div className="grid grid-cols-2 gap-2 border-t border-line p-4 sm:grid-cols-4">
          {GRADES.map((g) => (
            <button
              key={g}
              type="button"
              disabled={saving}
              onClick={() => grade(g)}
              className={`rounded-xl border px-3 py-2 text-sm transition-colors disabled:opacity-50 ${
                g === 'again' ? 'border-sev-critical/40 hover:bg-sev-critical/10' : g === 'good' ? 'border-accent/40 hover:bg-accent/10' : 'border-line hover:bg-surface-2'
              }`}
            >
              <span className="block font-semibold">{GRADE_LABEL[g]}</span>
              <span className="block text-[11px] text-subtle">{GRADE_HINT[g]} · {describeInterval(schedule(card, g).intervalDays)}</span>
            </button>
          ))}
        </div>
      )}
      {error && <p className="px-5 pb-4 text-sm text-sev-critical" role="alert">{error}</p>}
    </div>
  );
}
