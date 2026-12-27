import { describe, expect, test } from "vitest";
import { curvePoint, edgeCurve } from "./graphEdgeCurve";
import { placeLabels } from "./graphLabelPlacement";
import { GRAPH_NODE_WIDTH, type GraphPositions } from "./graphLayout";

const label = (key: string, positions: GraphPositions) => ({ key, curve: edgeCurve(positions.a, positions.b), text: "Call 1" });

describe("placeLabels", () => {
  test("keeps the middle when it is free", () => {
    const positions = { a: { x: 0, y: 0 }, b: { x: 500, y: 0 } };

    expect(placeLabels([label("e", positions)], positions).get("e")?.at).toBe(0.5);
  });

  test("slides off a node that covers the middle", () => {
    const positions = { a: { x: 0, y: 0 }, inTheWay: { x: 310, y: 0 }, b: { x: 620, y: 0 } };
    const { at } = placeLabels([label("e", positions)], positions).get("e")!;

    expect(at).not.toBe(0.5);
    const centre = curvePoint(edgeCurve(positions.a, positions.b), at);
    expect(centre.x < 310 || centre.x > 310 + GRAPH_NODE_WIDTH).toBe(true);
  });

  test("keeps two labels of the same curve apart", () => {
    const positions = { a: { x: 0, y: 0 }, b: { x: 700, y: 300 } };
    const placed = placeLabels([label("one", positions), label("two", positions)], positions);

    expect(placed.get("one")?.at).toBe(0.5);
    expect(placed.get("two")?.at).not.toBe(0.5);
  });

  test("shares a spot clear of nodes when every one has a label, and takes the middle when nodes cover all", () => {
    const short = { a: { x: 0, y: 0 }, b: { x: 260, y: 0 } };
    const twins = placeLabels([label("one", short), label("two", short)], short);
    expect(twins.get("two")).toEqual(twins.get("one"));

    const touching = { a: { x: 0, y: 0 }, b: { x: 200, y: 0 } };
    expect(placeLabels([label("e", touching)], touching).get("e")?.at).toBe(0.5);
  });

  test("writes a label short where only that fits, and leaves it out where nothing does", () => {
    const narrow = { a: { x: 0, y: 0 }, b: { x: GRAPH_NODE_WIDTH + 80, y: 0 } };
    const withShort = (key: string, positions: GraphPositions) => ({
      ...label(key, positions),
      text: "Call or reference 1",
      short: "1",
    });

    const placed = placeLabels([withShort("one", narrow), withShort("two", narrow)], narrow);
    expect(placed.get("one")?.text).toBe("1");
    // Its neighbour has the middle; the short form slides off it.
    expect(placed.get("two")?.text).toBe("1");
    expect(placed.get("two")?.at).not.toBe(placed.get("one")?.at);

    const touching = { a: { x: 0, y: 0 }, b: { x: GRAPH_NODE_WIDTH, y: 0 } };
    expect(placeLabels([withShort("one", touching)], touching).size).toBe(0);
  });
});
