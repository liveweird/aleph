import { describe, expect, test } from "vitest";
import { queryFragment, readQueryFragment } from "./queryFragment";

describe("the query in an address's fragment", () => {
  test("comes back as it was written", () => {
    const query = "MATCH (a:type {name: 'x #&% \u{1F980}'})\nRETURN a";
    expect(queryFragment(query).slice(1)).not.toMatch(/[ #\n]/);
    expect(readQueryFragment(queryFragment(query))).toBe(query);
  });

  test("is no query where it is none, does not decode, is blank or is too long", () => {
    expect(readQueryFragment("")).toBeUndefined();
    expect(readQueryFragment("#section")).toBeUndefined();
    expect(readQueryFragment("#query=%E0%A4%A")).toBeUndefined();
    expect(readQueryFragment("#query=%20%0A")).toBeUndefined();
    expect(readQueryFragment(queryFragment("a".repeat(2000)))).toHaveLength(2000);
    expect(readQueryFragment(queryFragment("a".repeat(2001)))).toBeUndefined();
    // Counted in UTF-16 units, as the server counts them.
    expect(readQueryFragment(queryFragment("\u{1F980}".repeat(1001)))).toBeUndefined();
  });

  test("writes half a surrogate pair as the replacement character instead of failing", () => {
    expect(readQueryFragment(queryFragment("a\uD800b"))).toBe("a\uFFFDb");
  });
});
