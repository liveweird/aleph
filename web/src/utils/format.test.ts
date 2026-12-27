import { describe, expect, test } from "vitest";
import { formatBytes, formatCount, formatShare } from "./format";

describe("number formats", () => {
  test("groups digits as the language does", () => {
    expect(formatCount(61_234, "en")).toBe("61,234");
    expect(formatCount(61_234, "pl")).toMatch(/61\s234/);
  });

  test("gives a share, and none of nothing", () => {
    expect(formatShare(1, 3, "en")).toBe("33.3%");
    expect(formatShare(0, 0, "en")).toBeUndefined();
  });

  test("picks the unit that keeps a size at one or more", () => {
    expect(formatBytes(0, "en")).toBe("0 bytes");
    expect(formatBytes(1500, "en")).toBe("1.5 kB");
    expect(formatBytes(2_500_000, "en")).toBe("2.5 MB");
    expect(formatBytes(3_000_000_000_000, "en")).toBe("3,000 GB");
  });
});
