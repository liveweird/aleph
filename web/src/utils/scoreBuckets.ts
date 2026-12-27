// The bars of the spread of scores. Ported from Flow's distribution, which the server cuts into ranges; here they are
// cut from the scores themselves.
import type { ScoreSpread } from "../api/revisions";

/** How many ranges of equal width stand before the open one, at most. */
const MAX_RANGES = 20;

interface ScoreBucket {
  from: number;
  /** The last score of the range; absent in the open range that ends the long tail. */
  to?: number;
  functions: number;
}

/**
 * Ranges of equal width that reach at least the 98th percentile, then one open range for what lies above, so that one
 * function far out does not flatten the others. A range that no score falls in stays, with none.
 */
export function scoreBuckets({ scores, p98, max }: ScoreSpread): ScoreBucket[] {
  const width = Math.max(1, Math.ceil((p98 + 1) / MAX_RANGES));
  // At least every score up to the last range's end; never a range above the highest score.
  const reach = width === 1 ? MAX_RANGES : Math.ceil((p98 + 1) / width) * width;
  const end = Math.min(reach, Math.ceil((max + 1) / width) * width);
  const buckets: ScoreBucket[] = Array.from({ length: end / width }, (_, index) => ({
    from: index * width,
    to: index * width + width - 1,
    functions: 0,
  }));
  const tail: ScoreBucket = { from: end, functions: 0 };
  for (const { score, callables } of scores) {
    const bucket = score < end ? buckets[Math.floor(score / width)] : tail;
    bucket.functions += callables;
  }
  return tail.functions > 0 ? [...buckets, tail] : buckets;
}
