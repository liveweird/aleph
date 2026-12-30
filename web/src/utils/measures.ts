// What may be said of the measures of a revision. Not measured is never 0: every page asks here why a number is missing.
import type { ParseKeys } from "i18next";
import type { ElementDetail, ElementDetailFan, ElementSummary, FlowConstruct } from "../api/elements";
import type { Revision } from "../api/revisions";
import { HISTORY_GAP_LABELS } from "./indexLabels";
import type { MapMeasure } from "./mapMeasures";

/**
 * Why a measure is missing. Indexing again helps only where the revision was made without measuring it: where no file
 * was read, or the references of none, another run would end the same way.
 */
type Unmeasured = "NOTHING_READ" | "NO_REFERENCES" | "NOT_MEASURED";

/** Whether the second reading took no file, so that nothing that needs references could be measured. */
export function noReferencesRead(revision: Revision): boolean {
  const { indexed, syntaxErrors, withoutReferences } = revision.files;
  return withoutReferences > 0 && withoutReferences === indexed + syntaxErrors;
}

/**
 * Whether what the element uses, and what uses it, was looked for: nothing found is none only then. The server says it of
 * every element, and leaves it out where there was nothing to read.
 */
export const referencesKnown = (element: Pick<ElementSummary, "referencesRead">): boolean => element.referencesRead !== false;

/**
 * Whether nothing found using the element means that nothing uses it. Not so for a setting and what holds settings alone
 * that nothing was found to read: only some ways of reading a setting are followed, so their fan numbers then leave out
 * what uses them.
 */
export const usedByFollowed = ({ measures }: Pick<ElementSummary, "measures">): boolean =>
  measures?.fan === undefined || measures.fan.fanIn !== undefined;

/** A settings file or one of its keys: its history is that of its file as a whole. */
export const holdsSettings = ({ kind }: Pick<ElementSummary, "kind">): boolean => kind.startsWith("appsettings.");

/** Made by a framework of the declaration it sits in, such as an endpoint: it has no code, so the declaration has the numbers. */
export const isDerived = ({ evidence }: Pick<ElementDetail, "evidence">): boolean => evidence !== undefined;

const withoutGroup = (revision: Revision): Unmeasured =>
  noReferencesRead(revision) ? "NO_REFERENCES" : "NOT_MEASURED";

/** Why a revision has no measures at all. */
export function unmeasured(revision: Revision): Unmeasured | undefined {
  if (revision.files.indexed + revision.files.syntaxErrors === 0) return "NOTHING_READ";
  return revision.measures === undefined ? withoutGroup(revision) : undefined;
}

export const UNMEASURED_LABELS: Record<Unmeasured, ParseKeys> = {
  NOTHING_READ: "measures.nothingRead",
  NO_REFERENCES: "measures.noReferences",
  NOT_MEASURED: "measures.indexAgain",
};

/** What to say of one group of measures that the revision lacks, such as its fan numbers. */
export const missingGroupLabel = (revision: Revision): ParseKeys =>
  revision.measures?.noCode ? "measures.noCode" : UNMEASURED_LABELS[withoutGroup(revision)];

/** Why the history is not all there; undefined where it is, or was never read. */
export function historyGapLabel(revision: Revision): ParseKeys | undefined {
  const state = revision.history?.state;
  return state === undefined || state === "COMPLETE" ? undefined : HISTORY_GAP_LABELS[state];
}

/** Why it is not known how often anything changed: the history is not all there, or it was read before Aleph counted. */
export const missingChangesLabel = (revision: Revision): ParseKeys => historyGapLabel(revision) ?? "measures.indexAgain";

/** What to say where a measured revision has no score of complexity. */
export const missingComplexityLabel = (revision: Revision): ParseKeys =>
  revision.measures?.noCode ? "measures.noCode" : "measures.spread.noComplexity";

/** Why nothing in the revision has the measure of a picture; undefined where it was measured. */
export function missingMeasureLabel(measure: MapMeasure, revision: Revision): ParseKeys | undefined {
  const { measures } = revision;
  const why = unmeasured(revision);
  if (why || !measures) return UNMEASURED_LABELS[why ?? "NOT_MEASURED"];
  if (measure === "cognitive") return measures.complexity ? undefined : missingComplexityLabel(revision);
  if (measure === "fanIn") return measures.fanCounted ? undefined : missingGroupLabel(revision);
  if (!measures.changesCounted) return missingChangesLabel(revision);
  if (measure !== "recentReaching") return undefined;
  if (!measures.reachCounted) return "codeMap.notCounted";
  // What a change reached is counted among what has fan numbers.
  return measures.fanCounted ? undefined : missingGroupLabel(revision);
}

/** The fewest commits of a known kind of which a share of fixes says something. Fewer are only counted. */
export const FEWEST_FOR_SHARE = 5;

/** The files that may hold code and were not read. Links and submodules hold none of the repository's. */
export function unreadFiles(revision: Revision): number {
  const skipped = revision.skipped.filter((row) => row.reason !== "SYMLINK" && row.reason !== "SUBMODULE");
  return [...skipped, ...revision.unlisted].reduce((sum, row) => sum + row.count, 0);
}

/** A construct of a kind this version does not know has no role. */
export const ROLE_LABELS: Record<NonNullable<FlowConstruct["role"]>, ParseKeys> = {
  BRANCH: "measures.role.BRANCH",
  ALTERNATIVE: "measures.role.ALTERNATIVE",
  OTHERWISE: "measures.role.OTHERWISE",
  SWITCH: "measures.role.SWITCH",
  CASE: "measures.role.CASE",
  LOOP: "measures.role.LOOP",
  HANDLER: "measures.role.HANDLER",
  JUMP: "measures.role.JUMP",
  OPERATOR: "measures.role.OPERATOR",
  FURTHER_OPERATOR: "measures.role.FURTHER_OPERATOR",
  PASSED_FUNCTION: "measures.role.PASSED_FUNCTION",
};

/** What the fan numbers of an element were counted among: the other elements of its own level. */
export const FAN_LEVEL_LABELS: Record<ElementDetailFan["level"], ParseKeys> = {
  MODULE: "measures.fan.among.MODULE",
  NAMESPACE: "measures.fan.among.NAMESPACE",
  FILE: "measures.fan.among.FILE",
  DECLARATION: "measures.fan.among.DECLARATION",
  MEMBER: "measures.fan.among.MEMBER",
};

/** A package and a module hold other elements and no code of their own. */
export const holdsNoCode = (category: ElementDetail["category"]) => category === "MODULE" || category === "NAMESPACE";
