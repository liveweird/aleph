import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { DependencyTotals } from "../api/elements";
import { formatCount } from "../utils/format";

/**
 * How many dependencies: the sure ones (exact and container) as the number, candidates beside it and never added in.
 * `computed` is false where the revision was made without binding names, which is not the same as none, and undefined
 * while that is not known yet. It only decides what nothing means: an element's own numbers are shown whenever it has
 * any. `read` is false where the references of the element's file were not read: nothing then is not none either.
 * `followed` is false where nothing yet follows what is counted: nothing then is not none, though all was read.
 */
export default function CertainCount({
  totals,
  computed,
  read = true,
  followed = true,
}: {
  totals: DependencyTotals;
  computed: boolean | undefined;
  read?: boolean;
  followed?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const counted = totals.exact + totals.container + totals.candidate > 0;
  if (!counted && (computed === false || !read || !followed)) {
    const why = computed === false ? "indexing.notComputed" : !read ? "indexing.files.notRead" : "elements.notFollowed";
    return (
      <Text span size="sm" c="dimmed">
        {t(why)}
      </Text>
    );
  }
  if (!counted && computed === undefined) return "…";
  return (
    <>
      {formatCount(totals.exact + totals.container, i18n.resolvedLanguage)}
      {totals.candidate > 0 && (
        <>
          {" "}
          <Text span size="xs" c="dimmed" style={{ whiteSpace: "nowrap" }}>
            {t("indexing.candidates", { value: formatCount(totals.candidate, i18n.resolvedLanguage) })}
          </Text>
        </>
      )}
    </>
  );
}
