import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { formatCount } from "../utils/format";
import type { Counts } from "../utils/tables";

/**
 * The words for how many endpoints can write and read a table, those only possibly apart. The function stays the same
 * while the language does, so that what is drawn with it is not drawn again.
 */
export function useEndpointUseWords() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage;
  return useCallback(
    (counts: Counts): string => {
      const value = (count: number) => ({ count, value: formatCount(count, language) });
      return [
        { sure: counts.writing, possibly: counts.possiblyWriting, words: "endpoints.tables.canWrite", only: "endpoints.tables.possiblyWrite" } as const,
        { sure: counts.reading, possibly: counts.possiblyReading, words: "endpoints.tables.canRead", only: "endpoints.tables.possiblyRead" } as const,
      ]
        .filter((one) => one.sure + one.possibly > 0)
        .map((one) => {
          if (one.sure === 0) return t(one.only, value(one.possibly));
          const more = one.possibly > 0 ? `, ${t("endpoints.words.more", value(one.possibly))}` : "";
          return `${t(one.words, value(one.sure))}${more}`;
        })
        .join("; ");
    },
    [t, language],
  );
}
