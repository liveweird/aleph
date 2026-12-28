import { Alert } from "@mantine/core";
import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import type { QueryCheck, QueryMeasure } from "../api/queries";
import type { Revision } from "../api/revisions";
import { useKinds } from "../hooks/useKinds";
import type { Measured } from "../utils/elementViews";
import { formatCount } from "../utils/format";
import { historyGapLabel, noReferencesRead, unmeasured } from "../utils/measures";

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
  return family === "FAN" && noReferencesRead(revision) ? "measures.noReferences" : "query.indexAgain";
}

/**
 * What the answer of a query has to be read with: that "none found" is not "there is none", and that a measure the query
 * reads is not in this index.
 */
export default function QueryNotices({
  check,
  revision,
  measured,
  found,
  elements,
}: {
  /** What `checkQuery` says of the applied query. */
  check: QueryCheck | undefined;
  revision: Revision | undefined;
  measured: Measured;
  /** How many elements the answer shows: without one, nothing is "none found" of. */
  found: number;
  /** The elements of the answer that are on the page. */
  elements: readonly { category: string; kind: string }[];
}) {
  const { t, i18n } = useTranslation();
  const { elementKinds } = useKinds();
  if (!check || !revision) return null;
  const number = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const total = revision.resolution?.total;
  // Nearly all that nothing is found to call are constructors, and only Kotlin's functions can be asked without them.
  const constructors =
    elementKinds?.some((one) => one.kind === "kotlin.function") &&
    elements.some(
      (element) => element.category === "CALLABLE" && element.kind.startsWith("kotlin.") && element.kind !== "kotlin.function",
    );
  return (
    <>
      {check.measures
        .filter((family) => measured[FAMILIES[family].measured] === false)
        .map((family) => {
          const next = remedy(revision, family);
          return (
            <Alert key={family} color="gray" variant="light">
              {t(FAMILIES[family].words)} {next && t(next)}
            </Alert>
          );
        })}
      {check.absence && found > 0 && (
        <Alert color="gray" variant="light">
          {total
            ? t("query.none", { unresolved: number(total.unresolved), references: number(total.references) })
            : t("query.noneUnbound")}
          {constructors && ` ${t("query.constructors")}`}
        </Alert>
      )}
    </>
  );
}
