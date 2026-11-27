'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, HelpCircle, XCircle } from 'lucide-react';
import type { QuizQuestion } from '@/lib/quiz';

interface Props {
  incidentId: string;
  questions: QuizQuestion[];
  isOwner: boolean;
}

export function StoryQuiz({ incidentId, questions, isOwner }: Props) {
  const [answers, setAnswers] = useState<Record<string, number>>({});

  if (questions.length === 0) return null;
  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.filter((q) => answers[q.key] === q.answer).length;

  const choose = (question: QuizQuestion, option: number) => {
    if (answers[question.key] !== undefined) return;
    setAnswers((prev) => ({ ...prev, [question.key]: option }));
    if (!isOwner) return;
    void fetch('/api/me/quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: question.key, incidentId, conceptSlug: question.conceptSlug, correct: option === question.answer }),
    }).catch(() => undefined);
  };

  return (
    <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="flex items-center gap-2 font-display text-lg font-semibold">
          <HelpCircle className="h-5 w-5 text-accent" aria-hidden="true" /> Check yourself
        </h3>
        <span className="text-xs text-subtle" aria-live="polite">
          {answeredCount === questions.length ? `${correctCount} of ${questions.length} correct` : `${questions.length} quick questions`}
        </span>
      </div>
      <ol className="mt-4 space-y-6">
        {questions.map((q, index) => {
          const chosen = answers[q.key];
          const answered = chosen !== undefined;
          return (
            <li key={q.key}>
              <p className="font-medium">
                {index + 1}. {q.prompt}
              </p>
              <div className="mt-2 grid gap-2" role="group" aria-label={`Answers for question ${index + 1}`}>
                {q.options.map((option, i) => {
                  const isCorrect = i === q.answer;
                  const isChosen = i === chosen;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => choose(q, i)}
                      disabled={answered}
                      className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-colors ${
                        !answered
                          ? 'border-line hover:border-line-strong hover:bg-surface-2'
                          : isCorrect
                            ? 'border-sev-low/60 bg-sev-low/10 text-fg'
                            : isChosen
                              ? 'border-sev-critical/50 bg-sev-critical/10 text-fg'
                              : 'border-line text-subtle'
                      }`}
                    >
                      {answered && isCorrect && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sev-low" aria-label="Correct answer" />}
                      {answered && isChosen && !isCorrect && <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-sev-critical" aria-label="Your answer" />}
                      <span>{option}</span>
                    </button>
                  );
                })}
              </div>
              {answered && (
                <p className="mt-2 rounded-lg bg-surface-2 p-3 text-sm text-muted">
                  <span className="font-semibold text-fg">{chosen === q.answer ? 'Correct. ' : 'Not quite. '}</span>
                  {q.explanation}
                  {chosen !== q.answer && q.conceptSlug && (
                    <>
                      {' '}
                      <Link href={`/learn/${q.conceptSlug}`} className="font-semibold text-accent hover:underline">
                        Review the lesson
                      </Link>
                      {isOwner && ' — added to your review queue.'}
                    </>
                  )}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {!isOwner && answeredCount > 0 && (
        <p className="mt-4 text-xs text-subtle">
          <Link href={`/login?next=/incident/${incidentId}`} className="link-underline">Sign in</Link> to save your answers and get missed concepts in your review queue.
        </p>
      )}
    </div>
  );
}
