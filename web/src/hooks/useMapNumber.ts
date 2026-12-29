import { useTranslation } from "react-i18next";
import { formatCount, formatDecimal } from "../utils/format";
import { MAP_MEASURE_STYLES, type MapMeasure, type Measured } from "../utils/mapMeasures";

/**
 * The number of a file or an element as it is written on the picture; the empty string where it was not measured. In a
 * period nothing fades, so it is a count.
 */
export function useMapNumber(measure: MapMeasure, inPeriod = false) {
  const { i18n } = useTranslation();
  const { of, weighted } = MAP_MEASURE_STYLES[measure];
  return (file: Measured) => {
    const value = of(file);
    if (value === undefined) return "";
    return weighted && !inPeriod && value > 0
      ? formatDecimal(value, i18n.resolvedLanguage)
      : formatCount(value, i18n.resolvedLanguage);
  };
}

/** What the mark on a box of the graph says in words: the measure and its number, or that it was not measured. */
export function useMarkWords(measure: MapMeasure | null) {
  const { t } = useTranslation();
  const number = useMapNumber(measure ?? "recentReaching");
  return (element: Measured) =>
    measure === null
      ? undefined
      : `${t(MAP_MEASURE_STYLES[measure].label)}: ${number(element) || t("measures.notMeasured")}`;
}
