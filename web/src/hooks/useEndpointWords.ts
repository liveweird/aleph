import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import type { Tally } from "../utils/endpoints";
import { formatCount } from "../utils/format";

/**
 * The words for what some endpoints lead to: how many tables they can write and read, those only possibly apart, and what
 * is not known. With [tableless] there is no table that anything could lead to, so stopping early promises no more. The
 * function stays the same while the language does, so that what is drawn with it is not drawn again.
 */
export function useEndpointWords(tableless = false) {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage;
  return useCallback(
    (tally: Tally, endpoints: number): string => {
      const value = (count: number) => ({ count, value: formatCount(count, language) });
      if (tally.notFollowed === endpoints) return t("endpoints.words.notFollowed");
      const said = [
        { sure: tally.writing, possibly: tally.possiblyWriting, words: "endpoints.words.write", only: "endpoints.words.possiblyWrite" } as const,
        { sure: tally.reading, possibly: tally.possiblyReading, words: "endpoints.words.read", only: "endpoints.words.possiblyRead" } as const,
      ]
        .filter((one) => one.sure + one.possibly > 0)
        .map((one) => {
          if (one.sure === 0) return t(one.only, value(one.possibly));
          const more = one.possibly > 0 ? `, ${t("endpoints.words.more", value(one.possibly))}` : "";
          return `${t(one.words, value(one.sure))}${more}`;
        })
        .join("; ");
      return [
        said || t("endpoints.words.none"),
        tally.notFollowed > 0 && t("endpoints.words.someNotFollowed", value(tally.notFollowed)),
        tally.cut > 0 &&
          (endpoints === 1
            ? t(tableless ? "endpoints.words.cutAlone" : "endpoints.words.cut")
            : t(tableless ? "endpoints.words.someCutAlone" : "endpoints.words.someCut", value(tally.cut))),
      ]
        .filter(Boolean)
        .join("; ");
    },
    [t, language, tableless],
  );
}
