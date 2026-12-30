// What the code map can colour a file by, and the graph mark a box with. The steps are fixed, so that one shade means the same in every repository.
import type { ParseKeys } from "i18next";
import type { components } from "../api/schema";
import type { ElementSortField } from "./elementViews";

export const MAP_MEASURES = ["recentReaching", "recent", "cognitive", "fanIn"] as const;
export type MapMeasure = (typeof MAP_MEASURES)[number];

/** Anything that measures were taken of. */
export interface Measured {
  measures?: components["schemas"]["ElementMeasures"];
}

interface MeasureStyle {
  label: ParseKeys;
  /** What the number counts, in a sentence. */
  meaning: ParseKeys;
  /** Both, where the changes of a period are counted: there nothing fades, so the number is a count. */
  inPeriod?: { label: ParseKeys; meaning: ParseKeys };
  /** Where each shade above that of 0 begins. The first is for everything above 0. */
  steps: readonly [number, number, number, number, number];
  /** What the element list calls the same number, to order by it. */
  field: ElementSortField;
  /** Whether it has decimals, as what is halved by age has. */
  weighted: boolean;
  /** Undefined where it was not measured, which is not 0. */
  of: (file: Measured) => number | undefined;
}

export const MAP_MEASURE_STYLES: Record<MapMeasure, MeasureStyle> = {
  recentReaching: {
    label: "codeMap.measure.recentReaching",
    meaning: "codeMap.meaning.recentReaching",
    inPeriod: { label: "period.map.recentReaching", meaning: "period.map.meaningRecentReaching" },
    field: "recentReaching",
    steps: [0, 1, 2, 4, 8],
    weighted: true,
    of: (file) => file.measures?.changes?.recentReaching,
  },
  recent: {
    label: "codeMap.measure.recent",
    meaning: "codeMap.meaning.recent",
    inPeriod: { label: "period.map.recent", meaning: "period.map.meaningRecent" },
    field: "recentChanges",
    steps: [0, 2, 5, 10, 20],
    weighted: true,
    of: (file) => file.measures?.changes?.recent,
  },
  cognitive: {
    label: "codeMap.measure.cognitive",
    meaning: "codeMap.meaning.cognitive",
    field: "cognitive",
    steps: [0, 10, 25, 50, 100],
    weighted: false,
    of: (file) => file.measures?.complexity?.cognitive,
  },
  fanIn: {
    label: "codeMap.measure.fanIn",
    meaning: "codeMap.meaning.fanIn",
    field: "fanIn",
    steps: [0, 5, 10, 20, 40],
    weighted: false,
    of: (file) => file.measures?.fan?.fanIn,
  },
};

/** What a measure is called and what it counts, in the whole history or in a period. */
export function mapMeasureWords(measure: MapMeasure, inPeriod: boolean) {
  const style = MAP_MEASURE_STYLES[measure];
  return (inPeriod && style.inPeriod) || style;
}

export const isMapMeasure = (value: unknown): value is MapMeasure =>
  (MAP_MEASURES as readonly unknown[]).includes(value);

/** 0 for 0, 1 to 5 for the five shades, and none where it was not measured. */
export type Shade = 0 | 1 | 2 | 3 | 4 | 5 | "none";
export const SHADES: readonly Shade[] = [0, 1, 2, 3, 4, 5, "none"];

export function shadeOf(measure: MapMeasure, value: number | undefined): Shade {
  if (value === undefined) return "none";
  if (value <= 0) return 0;
  const { steps } = MAP_MEASURE_STYLES[measure];
  return (steps.findLastIndex((step, index) => index === 0 || value >= step) + 1) as Shade;
}

/** The numbers one shade stands for: from, and up to; without an end for the strongest. */
export function shadeRange(
  measure: MapMeasure,
  shade: 1 | 2 | 3 | 4 | 5,
  weighted: boolean = MAP_MEASURE_STYLES[measure].weighted,
): { from: number; to?: number } {
  const { steps } = MAP_MEASURE_STYLES[measure];
  const from = steps[shade - 1];
  const next = steps.at(shade);
  // Counts have no numbers between them, so that a range ends before the next begins.
  if (weighted) return { from, to: next };
  return { from: Math.max(from, 1), to: next === undefined ? undefined : next - 1 };
}
