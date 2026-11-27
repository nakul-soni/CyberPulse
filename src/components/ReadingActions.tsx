'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bookmark, BookmarkCheck, Check, CheckCircle2, NotebookPen } from 'lucide-react';

export interface ReadingState {
  read: boolean;
  bookmarked: boolean;
  note: string;
}

export function ReadingActions({ incidentId, initial, isOwner }: { incidentId: string; initial: ReadingState; isOwner: boolean }) {
  const [state, setState] = useState(initial);
  const [noteDraft, setNoteDraft] = useState(initial.note);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!isOwner) {
    return (
      <section className="card p-5">
        <h2 className="font-display text-lg font-semibold">Track your learning</h2>
        <p className="mt-2 text-sm text-muted">Sign in to mark stories as read, bookmark them and keep private notes.</p>
        <Link href={`/login?next=/incident/${incidentId}`} className="mt-3 inline-flex rounded-full bg-fg px-4 py-2 text-sm font-semibold text-bg hover:opacity-85">
          Sign in
        </Link>
      </section>
    );
  }

  const save = async (patch: Partial<ReadingState>) => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/me/read/${incidentId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error(res.status === 401 ? 'Session expired. Sign in again.' : 'Could not save.');
      const body = (await res.json()) as { data: ReadingState & { cardsAdded?: number } };
      setState({ read: body.data.read, bookmarked: body.data.bookmarked, note: body.data.note });
      if (patch.note !== undefined) setMessage('Note saved');
      else if (body.data.cardsAdded) setMessage(`${body.data.cardsAdded} new concept${body.data.cardsAdded === 1 ? '' : 's'} added to your flashcards`);
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card p-5">
      <h2 className="font-display text-lg font-semibold">Your learning</h2>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => save({ read: !state.read })}
          disabled={saving}
          aria-pressed={state.read}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
            state.read ? 'border-sev-low/50 bg-sev-low/10 text-fg' : 'border-line text-muted hover:text-fg'
          }`}
        >
          {state.read ? <CheckCircle2 className="h-4 w-4" /> : <Check className="h-4 w-4" />}
          {state.read ? 'Read' : 'Mark read'}
        </button>
        <button
          type="button"
          onClick={() => save({ bookmarked: !state.bookmarked })}
          disabled={saving}
          aria-pressed={state.bookmarked}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
            state.bookmarked ? 'border-accent/50 bg-accent/10 text-fg' : 'border-line text-muted hover:text-fg'
          }`}
        >
          {state.bookmarked ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
          {state.bookmarked ? 'Saved' : 'Bookmark'}
        </button>
      </div>
      <label htmlFor="story-note" className="mt-4 flex items-center gap-1.5 text-xs font-medium text-subtle">
        <NotebookPen className="h-3.5 w-3.5" /> Private note
      </label>
      <textarea
        id="story-note"
        value={noteDraft}
        onChange={(e) => setNoteDraft(e.target.value.slice(0, 5000))}
        rows={4}
        placeholder="What did you learn? What do you want to look up?"
        className="mt-1.5 w-full rounded-xl border border-line bg-bg p-3 text-sm text-fg placeholder:text-subtle focus:border-accent focus:outline-none"
      />
      <div className="mt-2 flex items-center justify-between">
        <span className="text-xs text-subtle" aria-live="polite">{message}</span>
        <button
          type="button"
          onClick={() => save({ note: noteDraft })}
          disabled={saving || noteDraft === state.note}
          className="rounded-full border border-line px-3 py-1.5 text-xs font-medium text-fg hover:border-line-strong disabled:opacity-50"
        >
          Save note
        </button>
      </div>
    </section>
  );
}
