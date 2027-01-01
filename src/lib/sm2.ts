// SuperMemo 2. Ratings 1-4 from the UI map to SM-2 qualities 1, 3, 4 and 5.
export const RATING_QUALITY: Record<number, number> = { 1: 1, 2: 3, 3: 4, 4: 5 };

export type CardState = { easeFactor: number; interval: number; repetition: number };

export function sm2(state: CardState, quality: number): CardState {
  let { easeFactor, interval, repetition } = state;
  if (quality < 3) {
    repetition = 0;
    interval = 1;
  } else {
    repetition += 1;
    interval = repetition === 1 ? 1 : repetition === 2 ? 6 : Math.round(interval * easeFactor);
  }
  easeFactor = Math.max(1.3, easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
  return { easeFactor: Math.round(easeFactor * 100) / 100, interval, repetition };
}

export const addDays = (d: Date, days: number) => new Date(d.getTime() + days * 86_400_000);
