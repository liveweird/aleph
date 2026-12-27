import { afterEach, describe, expect, test, vi } from "vitest";
import { indexJob, openJob } from "../test/fixtures";
import { pollWhile } from "./indexJobs";

const NOW = 1_790_000_200_000;

describe("pollWhile", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("asks every second while a job waits or has only just started, then every five", () => {
    vi.useFakeTimers({ now: NOW });
    const startedAt = (ago: number) => openJob({ startedAt: NOW - ago });

    expect(pollWhile(true, indexJob({ status: "PENDING", startedAt: undefined }))).toBe(1_000);
    expect(pollWhile(true, startedAt(9_000))).toBe(1_000);
    expect(pollWhile(true, startedAt(10_000))).toBe(5_000);
    expect(pollWhile(true, startedAt(3_600_000), startedAt(2_000))).toBe(1_000);
  });

  test("keeps to five seconds for a clock that is far off and for what has ended, and stops when nothing is open", () => {
    vi.useFakeTimers({ now: NOW });

    expect(pollWhile(true, openJob({ startedAt: NOW + 3_600_000 }))).toBe(5_000);
    expect(pollWhile(true, openJob({ startedAt: undefined }))).toBe(5_000);
    expect(pollWhile(true, indexJob({ startedAt: NOW }), undefined)).toBe(5_000);
    expect(pollWhile(false, openJob({ startedAt: NOW }))).toBe(false);
  });
});
