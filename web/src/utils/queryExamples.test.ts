import { describe, expect, test } from "vitest";
import en from "../locales/en/query.json";
import { MAX_QUERY_LENGTH } from "./queryCaps";
import { QUERY_EXAMPLES } from "./queryExamples";

// Whether each is a query is the server's to say: a test against a running one sends them through `checkQuery`.
describe("the examples the editor offers", () => {
  test("each have a sentence of their own and fit a query", () => {
    expect(QUERY_EXAMPLES.map((example) => example.label)).toEqual(
      Object.keys(en.example).map((key) => `query.example.${key}`),
    );
    for (const { query } of QUERY_EXAMPLES) {
      expect(query).toMatch(/^MATCH .* RETURN /);
      expect(query.length).toBeLessThanOrEqual(MAX_QUERY_LENGTH);
    }
  });

  test("name a kind of a plugin only where they say so", () => {
    for (const { query, kind } of QUERY_EXAMPLES) {
      expect(/:(\w+\.\w+)/.exec(query)?.[1]).toBe(kind);
    }
  });
});
