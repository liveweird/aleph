import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { formatCount } from "../utils/format";
import type { Counts } from "../utils/tables";

/**
 * The words for one cell: how many declarations read and write, those by candidates only apart. The function stays the
 * same while the language does, so that what is drawn with it is not drawn again.
 */
export function useUseWords() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage;
  return useCallback((counts: Counts): string => {
    const value = (count: number) => ({ count, value: formatCount(count, language) });
    return [
      counts.reading > 0 && t("tables.uses.read", value(counts.reading)),
      counts.possiblyReading > 0 && t("tables.uses.candidateRead", value(counts.possiblyReading)),
      counts.writing > 0 && t("tables.uses.write", value(counts.writing)),
      counts.possiblyWriting > 0 && t("tables.uses.candidateWrite", value(counts.possiblyWriting)),
    ]
      .filter(Boolean)
      .join(", ");
  }, [t, language]);
}
