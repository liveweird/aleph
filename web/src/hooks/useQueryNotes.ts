import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import type { QueryCheck, QueryMeasure } from "../api/queries";
import type { Revision } from "../api/revisions";
import type { Measured } from "../utils/elementViews";
import { formatCount } from "../utils/format";
import { isEndpointKind, isSettingsKind, isTableKind } from "../utils/indexLabels";
import { historyGapLabel, noReferencesRead, unmeasured } from "../utils/measures";
import { useKinds } from "./useKinds";

const FAMILIES: Record<QueryMeasure, { measured: keyof Measured; words: ParseKeys }> = {
  COMPLEXITY: { measured: "complexity", words: "query.missing.COMPLEXITY" },
  FAN: { measured: "fan", words: "query.missing.FAN" },
  CHANGES: { measured: "changes", words: "query.missing.CHANGES" },
  REACH: { measured: "reach", words: "query.missing.REACH" },
};

/** What would bring a missing measure: another index, unless the next one would end the same way. */
function remedy(revision: Revision, family: QueryMeasure): ParseKeys | undefined {
  const why = unmeasured(revision);
  if (why === "NOTHING_READ") return "measures.nothingRead";
  if (family === "CHANGES") return historyGapLabel(revision) ?? "query.indexAgain";
  // Where only data was read there is nothing to score or to count, however often it is indexed.
  if (family !== "REACH" && revision.measures?.noCode) return "measures.noCode";
  return family === "FAN" && noReferencesRead(revision) ? "measures.noReferences" : "query.indexAgain";
}

/**
 * What the answer of a query has to be read with: that "none found" is not "there is none" ([none]), and that a measure
 * the query reads is not in this index ([missing]).
 */
export function useQueryNotes(
  /** What `checkQuery` says of the applied query. */
  check: QueryCheck | undefined,
  revision: Revision | undefined,
  measured: Measured,
  /** How many elements the answer shows: without one, nothing is "none found" of. */
  found: number,
  /** Those of them that are at hand. */
  elements: readonly { category: string; kind: string }[],
): { missing: string[]; none?: string } {
  const { t, i18n } = useTranslation();
  const { elementKinds } = useKinds();
  if (!check || !revision) return { missing: [] };
  const number = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const missing = check.measures
    .filter((family) => measured[FAMILIES[family].measured] === false)
    .map((family) => {
      const next = remedy(revision, family);
      return [t(FAMILIES[family].words), ...(next ? [t(next)] : [])].join(" ");
    });
  if (!check.absence || found === 0) return { missing };
  const total = revision.resolution?.total;
  // Nearly all that nothing is found to call are constructors, and only Kotlin's functions can be asked without them.
  const constructors =
    elementKinds?.some((one) => one.kind === "kotlin.function") &&
    elements.some(
      (element) => element.category === "CALLABLE" && element.kind.startsWith("kotlin.") && element.kind !== "kotlin.function",
    );
  // Which code reads a setting is followed only in part, so a missing count of users says little.
  const settings = elements.some((element) => isSettingsKind(element.kind));
  const endpoints = elements.some((element) => isEndpointKind(element.kind));
  const tables = elements.some((element) => isTableKind(element.kind));
  const unread = revision.files.withoutReferences;
  const none = [
    total && total.references > 0
      ? t("query.none", { unresolved: number(total.unresolved), references: number(total.references) })
      : t("query.noneUnbound"),
    ...(unread > 0 ? [t("indexing.overview.dependenciesMissing", { value: number(unread) })] : []),
    ...(constructors ? [t("query.constructors")] : []),
    ...(endpoints ? [t("query.endpoints")] : []),
    ...(tables ? [t("query.tables")] : []),
    ...(settings ? [t("query.settings")] : []),
  ];
  return { missing, none: none.join(" ") };
}
