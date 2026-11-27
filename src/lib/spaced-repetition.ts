export type Grade = 'again' | 'hard' | 'good' | 'easy';

export const GRADES: Grade[] = ['again', 'hard', 'good', 'easy'];

export interface CardState {
  ease: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
}

export interface ScheduledCard extends CardState {
  dueAt: Date;
}

const DAY = 86400000;
const MIN_EASE = 1.3;
const RELEARN_MS = 10 * 60 * 1000;
export const MATURE_INTERVAL_DAYS = 21;

export const NEW_CARD: CardState = { ease: 2.5, intervalDays: 0, repetitions: 0, lapses: 0 };

export function schedule(card: CardState, grade: Grade, now: Date = new Date()): ScheduledCard {
  if (grade === 'again') {
    return {
      ease: Math.max(MIN_EASE, card.ease - 0.2),
      intervalDays: 0,
      repetitions: 0,
      lapses: card.lapses + 1,
      dueAt: new Date(now.getTime() + RELEARN_MS),
    };
  }

  const repetitions = card.repetitions + 1;
  let intervalDays: number;
  let ease = card.ease;

  if (grade === 'hard') {
    intervalDays = Math.max(1, Math.round(Math.max(1, card.intervalDays) * 1.2));
    ease = Math.max(MIN_EASE, ease - 0.15);
  } else if (repetitions === 1) {
    intervalDays = grade === 'easy' ? 4 : 1;
  } else if (repetitions === 2) {
    intervalDays = grade === 'easy' ? 6 : 3;
  } else {
    intervalDays = Math.round(Math.max(1, card.intervalDays) * ease * (grade === 'easy' ? 1.3 : 1));
  }
  if (grade === 'easy') ease += 0.15;

  intervalDays = Math.min(intervalDays, 365);
  return { ease, intervalDays, repetitions, lapses: card.lapses, dueAt: new Date(now.getTime() + intervalDays * DAY) };
}

export function isMature(card: Pick<CardState, 'intervalDays'>): boolean {
  return card.intervalDays >= MATURE_INTERVAL_DAYS;
}

export function describeInterval(days: number): string {
  if (days <= 0) return 'in 10 minutes';
  if (days === 1) return 'tomorrow';
  if (days < 30) return `in ${days} days`;
  const months = Math.round(days / 30);
  return `in ${months} month${months === 1 ? '' : 's'}`;
}
