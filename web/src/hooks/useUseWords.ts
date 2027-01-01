import { useTranslation } from "react-i18next";
import { formatCount } from "../utils/format";
import type { Counts } from "../utils/tables";

/** The words for one cell: how many declarations read and write, those by candidates only apart. */
export function useUseWords() {
  const { t, i18n } = useTranslation();
  return (counts: Counts): string => {
    const value = (count: number) => ({ count, value: formatCount(count, i18n.resolvedLanguage) });
    return [
      counts.reading > 0 && t("tables.uses.read", value(counts.reading)),
      counts.possiblyReading > 0 && t("tables.uses.candidateRead", value(counts.possiblyReading)),
      counts.writing > 0 && t("tables.uses.write", value(counts.writing)),
      counts.possiblyWriting > 0 && t("tables.uses.candidateWrite", value(counts.possiblyWriting)),
    ]
      .filter(Boolean)
      .join(", ");
  };
}
