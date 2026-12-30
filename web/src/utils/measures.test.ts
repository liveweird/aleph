import { expect, test } from "vitest";
import { elementSummary, revisionMeasures, revisionResponse } from "../test/fixtures";
import { missingMeasureLabel, referencesKnown } from "./measures";

const files = (withoutReferences: number) => ({ indexed: 12, syntaxErrors: 0, skipped: 0, noLanguage: 0, withoutReferences });
const mixed = revisionResponse({ files: files(5), measures: revisionMeasures() });
const unread = revisionResponse({ files: files(12), measures: revisionMeasures({ fanCounted: false }) });

test("what uses an element is not known only where the server says that its references were not read", () => {
  expect(referencesKnown(elementSummary({ referencesRead: false }))).toBe(false);
  expect(referencesKnown(elementSummary({ referencesRead: true }))).toBe(true);
  // A source set has no fan numbers of its own, however well its files were read.
  expect(referencesKnown(elementSummary({ category: "MODULE", kind: "jvm.source_set", size: 4 }))).toBe(true);
});

test("what a change reached is not measured where nothing has fan numbers", () => {
  expect(missingMeasureLabel("recentReaching", unread)).toBe("measures.noReferences");
  expect(missingMeasureLabel("recentReaching", mixed)).toBeUndefined();
  expect(missingMeasureLabel("recent", unread)).toBeUndefined();
});
