// What may be said of the measures of a revision. Not measured is never 0: every page asks here why a number is missing.
import type { ParseKeys } from "i18next";
import type { ElementDetail, ElementDetailFan, FlowConstruct } from "../api/elements";
import type { Revision } from "../api/revisions";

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
export const missingGroupLabel = (revision: Revision): ParseKeys => UNMEASURED_LABELS[withoutGroup(revision)];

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
