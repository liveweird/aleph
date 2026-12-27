import { describe, expect, test } from "vitest";
import { bezierPoint, placeLabels } from "./graphLabelPlacement";
import { GRAPH_NODE_WIDTH } from "./graphLayout";

const label = (key: string, sourceId: string, targetId: string) => ({ key, sourceId, targetId, text: "Call 1" });

describe("bezierPoint", () => {
  test("runs from the source to the target, through the middle between them", () => {
    const source = { x: 0, y: 0 };
    const target = { x: 400, y: 100 };

    expect(bezierPoint(source, target, 0)).toEqual(source);
    expect(bezierPoint(source, target, 1)).toEqual(target);
    expect(bezierPoint(source, target, 0.5)).toEqual({ x: 200, y: 50 });
  });

  test("bulges out of both ends when the target is behind the source", () => {
    const source = { x: 400, y: 0 };
    const target = { x: 0, y: 0 };

    expect(bezierPoint(source, target, 0.1).x).toBeGreaterThan(400);
    expect(bezierPoint(source, target, 0.9).x).toBeLessThan(0);
  });
});

describe("placeLabels", () => {
  test("keeps the middle when it is free", () => {
    const positions = { a: { x: 0, y: 0 }, b: { x: 500, y: 0 } };

    expect(placeLabels([label("e", "a", "b")], positions).get("e")).toBe(0.5);
  });

  test("slides off a node that covers the middle", () => {
    const positions = { a: { x: 0, y: 0 }, inTheWay: { x: 310, y: 0 }, b: { x: 620, y: 0 } };
    const at = placeLabels([label("e", "a", "b")], positions).get("e")!;

    expect(at).not.toBe(0.5);
    const centre = bezierPoint({ x: GRAPH_NODE_WIDTH, y: 28 }, { x: 620, y: 28 }, at);
    expect(centre.x < 310 || centre.x > 310 + GRAPH_NODE_WIDTH).toBe(true);
  });

  test("keeps two labels of the same curve apart", () => {
    const positions = { a: { x: 0, y: 0 }, b: { x: 700, y: 300 } };
    const placed = placeLabels([label("one", "a", "b"), label("two", "a", "b")], positions);

    expect(placed.get("one")).toBe(0.5);
    expect(placed.get("two")).not.toBe(0.5);
  });

  test("shares a spot clear of nodes when every one has a label, and takes the middle when nodes cover all", () => {
    const short = { a: { x: 0, y: 0 }, b: { x: 260, y: 0 } };
    const twins = placeLabels([label("one", "a", "b"), label("two", "a", "b")], short);
    expect(twins.get("two")).toBe(twins.get("one"));

    const touching = { a: { x: 0, y: 0 }, b: { x: 200, y: 0 } };
    expect(placeLabels([label("e", "a", "b")], touching).get("e")).toBe(0.5);
  });
});
