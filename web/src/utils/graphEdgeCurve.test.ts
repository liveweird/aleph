import { describe, expect, test } from "vitest";
import { curvePath, curvePoint, edgeCurve, PAIR_SHIFT } from "./graphEdgeCurve";
import { GRAPH_NODE_HEIGHT, GRAPH_NODE_WIDTH } from "./graphLayout";

const middle = GRAPH_NODE_HEIGHT / 2;

describe("edgeCurve", () => {
  test("leaves by the right and enters by the left of a box further on", () => {
    const curve = edgeCurve({ x: 0, y: 0 }, { x: 600, y: 100 });

    expect(curve.from).toEqual({ x: GRAPH_NODE_WIDTH, y: middle });
    expect(curve.to).toEqual({ x: 600, y: 100 + middle });
    expect(curvePoint(curve, 0)).toEqual(curve.from);
    expect(curvePoint(curve, 1)).toEqual(curve.to);
    expect(curvePoint(curve, 0.5)).toEqual({ x: (GRAPH_NODE_WIDTH + 600) / 2, y: 50 + middle });
  });

  test("turns round for a box behind, and stays between the two", () => {
    const curve = edgeCurve({ x: 600, y: 0 }, { x: 0, y: 0 });

    expect(curve.from).toEqual({ x: 600, y: middle });
    expect(curve.to).toEqual({ x: GRAPH_NODE_WIDTH, y: middle });
    for (const t of [0.1, 0.5, 0.9]) {
      expect(curvePoint(curve, t).x).toBeGreaterThan(GRAPH_NODE_WIDTH);
      expect(curvePoint(curve, t).x).toBeLessThan(600);
    }
  });

  test("swings out to the side between two boxes of one column", () => {
    const curve = edgeCurve({ x: 0, y: 0 }, { x: 0, y: 400 });

    expect(curve.from.x).toBe(GRAPH_NODE_WIDTH);
    expect(curve.to.x).toBe(GRAPH_NODE_WIDTH);
    expect(curvePoint(curve, 0.5).x).toBeGreaterThan(GRAPH_NODE_WIDTH + 30);
  });

  test("runs two opposite edges apart, so that neither covers the other", () => {
    const a = { x: 0, y: 0 };
    const b = { x: 360, y: 0 };
    const there = curvePoint(edgeCurve(a, b, -PAIR_SHIFT), 0.5);
    const back = curvePoint(edgeCurve(b, a, PAIR_SHIFT), 0.5);

    expect(there.x).toBe(back.x);
    expect(back.y - there.y).toBe(2 * PAIR_SHIFT);
  });

  test("is written as an SVG path", () => {
    expect(curvePath(edgeCurve({ x: 0, y: 0 }, { x: 300, y: 0 }))).toBe("M200,28 C250,28 250,28 300,28");
  });
});
