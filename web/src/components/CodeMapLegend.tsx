import { Group, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { formatCount } from "../utils/format";
import { MAP_MEASURE_STYLES, shadeOf, shadeRange, SHADES, type MapMeasure, type Measured, type Shade } from "../utils/mapMeasures";
import classes from "./CodeMap.module.css";

/** Which numbers each shade stands for, and how many of the files drawn have it, where files are given. */
export default function CodeMapLegend({
  files,
  measure,
  inPeriod = false,
}: {
  files?: readonly Measured[];
  measure: MapMeasure;
  /** In a period nothing fades, so a measure that is halved by age is a count. */
  inPeriod?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const { of } = MAP_MEASURE_STYLES[measure];
  const weighted = MAP_MEASURE_STYLES[measure].weighted && !inPeriod;
  const found = new Map<Shade, number>();
  for (const file of files ?? []) {
    const shade = shadeOf(measure, of(file));
    found.set(shade, (found.get(shade) ?? 0) + 1);
  }
  const words = (shade: Shade) => {
    if (shade === "none") return t("measures.notMeasured");
    if (shade === 0) return count(0);
    const { from, to } = shadeRange(measure, shade, weighted);
    if (to === undefined) return t("codeMap.legend.more", { from: count(from) });
    if (shade === 1 && weighted) return t("codeMap.legend.upTo", { to: count(to) });
    if (to === from) return count(from);
    return t("codeMap.legend.range", { from: count(from), to: count(to) });
  };
  return (
    <Group component="ul" aria-label={t("codeMap.legend.label")} gap="4px 16px" p={0} m={0} style={{ listStyle: "none" }}>
      {/* Without fading, a step may hold no whole number: nothing can have its shade. */}
      {SHADES.filter((shade) => {
        if (weighted || shade === "none" || shade === 0) return true;
        const { from, to } = shadeRange(measure, shade, weighted);
        return to === undefined || to >= from;
      }).map((shade) => (
        <Group key={shade} component="li" gap={6} wrap="nowrap">
          <span className={`${classes.swatch} ${classes.shade}`} data-shade={shade} aria-hidden="true" />
          <Text size="xs">
            {words(shade)}
            {files && (
              <Text span size="xs" c="dimmed">
                {" "}
                ({t("codeMap.total", { count: found.get(shade) ?? 0, value: count(found.get(shade) ?? 0) })})
              </Text>
            )}
          </Text>
        </Group>
      ))}
    </Group>
  );
}
