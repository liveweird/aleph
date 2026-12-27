import { describe, expect, test } from "vitest";
import { scoreSpread } from "../test/fixtures";
import { scoreBuckets } from "./scoreBuckets";

const total = (buckets: { functions: number }[]) => buckets.reduce((sum, bucket) => sum + bucket.functions, 0);

describe("scoreBuckets", () => {
  test("gives each low score its own range and the long tail one open range", () => {
    const buckets = scoreBuckets(scoreSpread());

    expect(buckets).toHaveLength(21);
    expect(buckets[0]).toEqual({ from: 0, to: 0, functions: 900 });
    expect(buckets[2]).toEqual({ from: 2, to: 2, functions: 0 });
    expect(buckets[18]).toEqual({ from: 18, to: 18, functions: 29 });
    expect(buckets[20]).toEqual({ from: 20, functions: 1 });
    expect(total(buckets)).toBe(1509);
  });

  test("widens the ranges so that they reach the 98th percentile", () => {
    const buckets = scoreBuckets(
      scoreSpread({
        p98: 45,
        max: 100,
        scores: [
          { score: 0, callables: 5 },
          { score: 2, callables: 4 },
          { score: 45, callables: 2 },
          { score: 100, callables: 1 },
        ],
      }),
    );

    expect(buckets[0]).toEqual({ from: 0, to: 2, functions: 9 });
    expect(buckets.at(-2)).toEqual({ from: 45, to: 47, functions: 2 });
    expect(buckets.at(-1)).toEqual({ from: 48, functions: 1 });
    expect(buckets).toHaveLength(17);
  });

  test("ends at the highest score, with no open range, where there is no tail", () => {
    const buckets = scoreBuckets(scoreSpread({ p98: 2, max: 2, scores: [{ score: 2, callables: 3 }] }));

    expect(buckets.map((bucket) => bucket.from)).toEqual([0, 1, 2]);
    expect(buckets.at(-1)).toEqual({ from: 2, to: 2, functions: 3 });
  });

  test("has one range where every function scores 0", () => {
    expect(scoreBuckets(scoreSpread({ p98: 0, max: 0, scores: [{ score: 0, callables: 7 }] }))).toEqual([
      { from: 0, to: 0, functions: 7 },
    ]);
  });
});
