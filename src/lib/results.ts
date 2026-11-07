/** Pure functions that turn raw vote counts into display-ready poll results. */

export type ChoiceResult = {
  kind: "choice";
  totalResponses: number;
  options: { id: string; label: string; count: number; percent: number }[];
};

export type WordCloudResult = {
  kind: "word_cloud";
  totalResponses: number;
  words: { text: string; count: number }[];
};

export type RatingResult = {
  kind: "rating";
  totalResponses: number;
  average: number | null;
  distribution: { value: number; count: number; percent: number }[];
};

export type PollResult = ChoiceResult | WordCloudResult | RatingResult;

export const RATING_VALUES = [1, 2, 3, 4, 5] as const;
export const MAX_WORD_CLOUD_WORDS = 60;

/**
 * Whole-number percentages that always add up to exactly 100 (largest remainder method),
 * so a bar chart never shows 33% + 33% + 33%.
 */
export function wholePercentages(counts: number[]): number[] {
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (total === 0) return counts.map(() => 0);

  const exact = counts.map((count) => (count / total) * 100);
  const floored = exact.map(Math.floor);
  let remaining = 100 - floored.reduce((sum, value) => sum + value, 0);

  const byRemainder = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);

  for (const { index } of byRemainder) {
    if (remaining <= 0) break;
    floored[index] += 1;
    remaining -= 1;
  }
  return floored;
}

/**
 * Single choice: percentages of all votes, summing to 100.
 * Multiple choice: share of respondents who picked each option, so they can exceed 100 in total.
 */
export function buildChoiceResult(
  options: { id: string; label: string }[],
  countsByOptionId: Map<string, number>,
  totalResponses: number,
  mode: "single" | "multiple",
): ChoiceResult {
  const counts = options.map((option) => countsByOptionId.get(option.id) ?? 0);
  const percents =
    mode === "single"
      ? wholePercentages(counts)
      : counts.map((count) => (totalResponses === 0 ? 0 : Math.round((count / totalResponses) * 100)));

  return {
    kind: "choice",
    totalResponses,
    options: options.map((option, index) => ({
      id: option.id,
      label: option.label,
      count: counts[index],
      percent: percents[index],
    })),
  };
}

/** Trims and collapses whitespace. Applied before storing a word-cloud answer. */
export function cleanWordCloudAnswer(input: string): string {
  return input.trim().replace(/\s+/g, " ");
}

/** Groups answers case-insensitively and keeps the most frequent words first. */
export function buildWordCloudResult(
  answers: { text: string; count: number }[],
  totalResponses: number,
  limit = MAX_WORD_CLOUD_WORDS,
): WordCloudResult {
  const merged = new Map<string, number>();
  for (const { text, count } of answers) {
    const key = cleanWordCloudAnswer(text).toLowerCase();
    if (!key) continue;
    merged.set(key, (merged.get(key) ?? 0) + count);
  }

  const words = [...merged.entries()]
    .map(([text, count]) => ({ text, count }))
    .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text))
    .slice(0, limit);

  return { kind: "word_cloud", totalResponses, words };
}

export function buildRatingResult(rows: { rating: number; count: number }[]): RatingResult {
  const countByValue = new Map<number, number>();
  for (const { rating, count } of rows) countByValue.set(rating, (countByValue.get(rating) ?? 0) + count);

  const counts = RATING_VALUES.map((value) => countByValue.get(value) ?? 0);
  const totalResponses = counts.reduce((sum, count) => sum + count, 0);
  const weighted = RATING_VALUES.reduce((sum, value, index) => sum + value * counts[index], 0);
  const percents = wholePercentages(counts);

  return {
    kind: "rating",
    totalResponses,
    average: totalResponses === 0 ? null : Math.round((weighted / totalResponses) * 10) / 10,
    distribution: RATING_VALUES.map((value, index) => ({
      value,
      count: counts[index],
      percent: percents[index],
    })),
  };
}

/** Font size step (1-5) for a word, relative to the most popular word. */
export function wordWeight(count: number, maxCount: number): 1 | 2 | 3 | 4 | 5 {
  if (maxCount <= 0) return 1;
  return Math.max(1, Math.min(5, Math.ceil((count / maxCount) * 5))) as 1 | 2 | 3 | 4 | 5;
}
