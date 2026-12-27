import "@mantine/charts/styles.layer.css";
import { BarChart } from "@mantine/charts";
import { useTranslation } from "react-i18next";
import { formatCount } from "../utils/format";

/** The height in pixels of the smallest bar, so that a few functions among thousands are still seen. */
const MIN_BAR = 3;

interface HistogramBar {
  /** The range as it is written under the bar. */
  range: string;
  functions: number;
}

/**
 * How many functions have a score in each range: one series in the accent, the open range that ends the long tail being
 * named by its label. A range with a few functions among many still shows a sliver, and an empty one nothing. The
 * picture is one image to a screen reader, named by `label`; its numbers are in the text and the table around it. A lazy
 * chunk: recharts stays out of every other page. Ported from Flow.
 */
export default function ScoreHistogram({ bars, label }: { bars: HistogramBar[]; label: string }) {
  const { t, i18n } = useTranslation();
  return (
    <div role="img" aria-label={label}>
      <BarChart
        h={240}
        data={bars.map(({ range, functions }) => ({ range, functions }))}
        dataKey="range"
        series={[{ name: "functions", label: t("measures.spread.functions"), color: "var(--aleph-chart-bar)" }]}
        xAxisLabel={t("measures.spread.axis")}
        yAxisLabel={t("measures.spread.functions")}
        tickLine="y"
        strokeDasharray="0"
        textColor="var(--mantine-color-dimmed)"
        valueFormatter={(value) => formatCount(value, i18n.resolvedLanguage)}
        yAxisProps={{ allowDecimals: false }}
        // As a function, so that a range with no function stays empty: a plain number would draw it too.
        barProps={{ maxBarSize: 24, radius: [4, 4, 0, 0], minPointSize: (value) => (value ? MIN_BAR : 0) }}
        // The image holds nothing that takes the focus; the table has every number.
        barChartProps={{ accessibilityLayer: false, margin: { bottom: 16, left: 8 } }}
      />
    </div>
  );
}
