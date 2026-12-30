import { Alert } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { Revision } from "../api/revisions";
import type { Measured } from "../utils/elementViews";
import { formatCount } from "../utils/format";
import { historyGapLabel, noReferencesRead, UNMEASURED_LABELS, unmeasured, unreadFiles } from "../utils/measures";

/** What this list cannot show of the measures, and why. */
export default function MeasuresNotices({
  revision,
  measured,
  byScore,
  containers,
}: {
  revision: Revision;
  measured: Measured;
  /** Whether the list is asked to be ordered by the scores. */
  byScore: boolean;
  /** Whether packages or modules can be among the rows. */
  containers: boolean;
}) {
  const { t, i18n } = useTranslation();
  const why = unmeasured(revision);
  const unread = unreadFiles(revision);
  const notices: string[] = [];
  if (why === "NOTHING_READ") {
    notices.push(t(UNMEASURED_LABELS[why]));
  } else {
    // Where the references of no file were read, one notice says it, and none asks to index again.
    if (noReferencesRead(revision) && (why || measured.fan === false)) {
      notices.push(t("measures.notice.noReferences"));
    } else if (why) {
      notices.push(t("measures.notice.indexAgain"));
    } else if (revision.measures?.noCode) {
      // Another index would find no code either.
      notices.push(t("measures.noCode"));
    } else if (measured.fan === false) {
      notices.push(t("measures.notice.noFan"));
    }
    if (!why && measured.changes === false) {
      const gap = historyGapLabel(revision);
      notices.push(gap ? `${t("measures.notice.noHistory")} ${t(gap)}` : t("measures.notice.noChanges"));
    }
    // Without a history at all the notice above says it.
    if (!why && measured.changes === true && measured.reach === false) notices.push(t("codeMap.notCounted"));
    if (byScore && measured.complexity === false && !revision.measures?.noCode) {
      notices.push(t("measures.notice.noComplexity"));
    }
    if (!why && containers && unread > 0) {
      notices.push(t("measures.notice.lowerBound", { value: formatCount(unread, i18n.resolvedLanguage) }));
    }
  }
  return notices.map((notice) => (
    <Alert key={notice} color="gray" variant="light">
      {notice}
    </Alert>
  ));
}
