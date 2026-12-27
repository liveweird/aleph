import { describe, expect, test } from "vitest";
import en from "../locales/en/graph.json";
import pl from "../locales/pl/graph.json";

// The badge, the filter and the edges write `certainty`; its explanation has to name the same three.
describe("the certainty words", () => {
  test.each([
    ["en", en],
    ["pl", pl],
  ])("are the same in the explanations (%s)", (_, words) => {
    for (const [certainty, word] of Object.entries(words.certainty)) {
      const explanation = words.explain[certainty as keyof typeof words.certainty];
      expect(explanation.toLowerCase().startsWith(`${word}:`)).toBe(true);
    }
  });
});
