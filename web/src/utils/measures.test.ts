import { describe, expect, test } from "vitest";
import { elementSummary, revisionMeasures, revisionResponse } from "../test/fixtures";
import { missingMeasureLabel, referencesKnown } from "./measures";

const FAN = { fan: { fanIn: 0, fanOut: 0, possibleFanIn: 0, possibleFanOut: 0 } };
const files = (withoutReferences: number) => ({ indexed: 12, syntaxErrors: 0, skipped: 0, noLanguage: 0, withoutReferences });
const mixed = revisionResponse({ files: files(5), measures: revisionMeasures() });
const unread = revisionResponse({ files: files(12), measures: revisionMeasures({ fanCounted: false }) });
const pack = { category: "NAMESPACE" as const, kind: "jvm.package" };

describe("Whether what uses an element was looked for", () => {
  test("is said by the element's file where the answer has it", () => {
    expect(referencesKnown({ ...elementSummary(), referencesRead: false }, mixed)).toBe(false);
    expect(referencesKnown({ ...elementSummary(), referencesRead: true }, unread)).toBe(true);
  });

  test("shows in the fan numbers of a row, a package or a module", () => {
    expect(referencesKnown(elementSummary({ measures: FAN }), mixed)).toBe(true);
    expect(referencesKnown(elementSummary(), mixed)).toBe(false);
    expect(referencesKnown(elementSummary({ ...pack, measures: FAN }), mixed)).toBe(true);
    expect(referencesKnown(elementSummary({ ...pack, size: 4 }), mixed)).toBe(false);
  });

  test("is so of a package with nothing in it, of what is outside, and before the revision is here", () => {
    expect(referencesKnown(elementSummary({ ...pack, size: 0 }), mixed)).toBe(true);
    expect(referencesKnown(elementSummary({ external: true }), unread)).toBe(true);
    expect(referencesKnown(elementSummary(), undefined)).toBe(true);
  });

  test("is not so of anything where no file was read for it, and not judged where nothing was measured", () => {
    expect(referencesKnown(elementSummary(), unread)).toBe(false);
    expect(referencesKnown(elementSummary(), revisionResponse({ files: files(0), measures: undefined }))).toBe(true);
  });
});

test("what a change reached is not measured where nothing has fan numbers", () => {
  expect(missingMeasureLabel("recentReaching", unread)).toBe("measures.noReferences");
  expect(missingMeasureLabel("recentReaching", mixed)).toBeUndefined();
  expect(missingMeasureLabel("recent", unread)).toBeUndefined();
});
