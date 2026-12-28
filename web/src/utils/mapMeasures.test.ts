import { describe, expect, it } from "vitest";
import { isMapMeasure, MAP_MEASURE_STYLES, MAP_MEASURES, shadeOf, shadeRange } from "./mapMeasures";

describe("the shades of the code map", () => {
  it("tell not measured from 0, and 0 from little", () => {
    expect([undefined, 0, 0.01, 0.99, 1, 3.9, 4, 8, 900].map((value) => shadeOf("recentReaching", value))).toEqual(
      ["none", 0, 1, 1, 2, 3, 4, 5, 5],
    );
    expect([1, 9, 10, 25, 50, 100].map((value) => shadeOf("cognitive", value))).toEqual([1, 1, 2, 3, 4, 5]);
  });

  it("are described by the range that they are given for", () => {
    const shades = [1, 2, 3, 4, 5] as const;
    for (const measure of MAP_MEASURES) {
      for (const shade of shades) {
        const { from, to } = shadeRange(measure, shade);
        expect(shadeOf(measure, from || 0.1)).toBe(shade);
        if (to !== undefined) expect(shadeOf(measure, MAP_MEASURE_STYLES[measure].weighted ? to - 0.01 : to)).toBe(shade);
      }
    }
    expect(shadeRange("fanIn", 1)).toEqual({ from: 1, to: 4 });
    expect(shadeRange("fanIn", 5)).toEqual({ from: 40, to: undefined });
  });

  it("know a measure from any other word", () => {
    expect([isMapMeasure("fanIn"), isMapMeasure("lines"), isMapMeasure(null)]).toEqual([true, false, false]);
  });
});
