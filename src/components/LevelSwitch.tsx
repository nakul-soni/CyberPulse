'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { GraduationCap } from 'lucide-react';
import type { ReadingLevel } from '@/lib/owner';

export function LevelSwitch({ level }: { level: ReadingLevel }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const choose = (next: ReadingLevel) => {
    if (next === level) return;
    document.cookie = `cp_level=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    startTransition(() => router.refresh());
  };

  return (
    <div
      className="inline-flex h-9 items-center gap-0.5 rounded-full border border-line bg-surface p-0.5 text-xs"
      role="group"
      aria-label="Reading level"
      title="Beginner shows simpler explanations and analogies; Practitioner shows technical detail"
    >
      <GraduationCap className="ml-2 mr-1 h-4 w-4 text-subtle" aria-hidden="true" />
      {(['beginner', 'practitioner'] as ReadingLevel[]).map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => choose(option)}
          aria-pressed={level === option}
          disabled={pending}
          className={`rounded-full px-2.5 py-1 font-medium capitalize transition-colors ${
            level === option ? 'bg-fg text-bg' : 'text-muted hover:text-fg'
          }`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
