import { describe, expect, test } from "vitest";
import { GRAPH_NODE_HEIGHT, GRAPH_NODE_WIDTH } from "./graphLayout";
import type { DrawnDependency } from "./graphModel";
import { openingView } from "./graphOpening";

const edge = (sourceId: string, targetId: string, counted: number): DrawnDependency => ({
  key: `${sourceId}${targetId}`,
  sourceId,
  targetId,
  certainty: "EXACT",
  counts: [],
  counted,
});
const box = { width: 1000, height: 600 };
const wide = { a: { x: 0, y: 0 }, hub: { x: 2000, y: 1000 }, b: { x: 4000, y: 2000 } };

describe("openingView", () => {
  test("opens whole what can be read whole, and what has no box to measure against", () => {
    expect(openingView({ a: { x: 0, y: 0 }, b: { x: 500, y: 0 } }, [], box, 0.65)).toBeUndefined();
    expect(openingView(wide, [], { width: 0, height: 0 }, 0.65)).toBeUndefined();
    expect(openingView({}, [], box, 0.65)).toBeUndefined();
  });

  test("opens a larger picture on the element with the most dependencies", () => {
    const view = openingView(wide, [edge("a", "hub", 5), edge("hub", "b", 5), edge("a", "b", 1)], box, 0.65);

    expect(view).toEqual({ x: 2000 + GRAPH_NODE_WIDTH / 2, y: 1000 + GRAPH_NODE_HEIGHT / 2 });
  });

  test("keeps the view inside the picture when that element is at its edge", () => {
    const view = openingView(wide, [edge("a", "hub", 1), edge("a", "b", 9)], box, 0.5)!;

    // Half a view in from the left and the top, not centred on the corner.
    expect(view.x).toBe((box.width / 2 - 40) / 0.5);
    expect(view.y).toBe((box.height / 2 - 40) / 0.5);
  });

  test("centres the axis along which the picture does fit", () => {
    const row = { a: { x: 0, y: 0 }, b: { x: 4000, y: 0 } };

    expect(openingView(row, [], box, 0.65)!.y).toBe(GRAPH_NODE_HEIGHT / 2);
  });

  test("opens a picture that is read from the top left there, whatever depends on what", () => {
    const view = openingView(wide, [edge("a", "hub", 5), edge("hub", "b", 5)], box, 0.5, true)!;
    expect(view).toEqual({ x: (box.width / 2 - 40) / 0.5, y: (box.height / 2 - 40) / 0.5 });
  });
});
