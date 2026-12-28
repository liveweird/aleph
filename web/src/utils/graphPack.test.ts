import { describe, expect, test } from "vitest";
import { layoutOptions, layoutPositions, type LayoutRequest } from "./graphLayout";
import { GRAPH_NODE_HEIGHT, GRAPH_NODE_WIDTH } from "./graphLayout";

const nodes = (count: number, cluster?: (index: number) => string | undefined) =>
  Array.from({ length: count }, (_, i) => ({ id: `n${i}`, ...(cluster?.(i) ? { cluster: cluster(i) } : {}) }));
const packed = (request: LayoutRequest) => layoutPositions({ ...request, options: layoutOptions(request.nodes.length, false, true) });

/** The width and height of what is laid out. */
function span(positions: ReturnType<typeof layoutPositions>) {
  const all = Object.values(positions);
  const of = (values: number[], box: number) => Math.max(...values) - Math.min(...values) + box;
  return { width: of(all.map((p) => p.x), GRAPH_NODE_WIDTH), height: of(all.map((p) => p.y), GRAPH_NODE_HEIGHT) };
}

function expectApart(positions: ReturnType<typeof layoutPositions>) {
  const all = Object.values(positions);
  for (const [i, a] of all.entries()) {
    for (const b of all.slice(i + 1)) {
      expect(Math.abs(a.x - b.x) >= GRAPH_NODE_WIDTH || Math.abs(a.y - b.y) >= GRAPH_NODE_HEIGHT).toBe(true);
    }
  }
}

describe("the layout of an answer", () => {
  test("has nothing to lay out for nothing", () => {
    expect(packed({ nodes: [], edges: [] })).toEqual({});
  });

  test("sets boxes without a line in a block that is wider than high, in the order given", () => {
    const positions = packed({ nodes: nodes(30), edges: [] });
    const { width, height } = span(positions);
    expect(width).toBeGreaterThan(height);
    expect(width).toBeLessThan(1700);
    expect(positions.n0).toEqual({ x: 0, y: 0 });
    expect(positions.n1.y).toBe(0);
    expectApart(positions);
  });

  test("sets many small frames on shelves, neither one row nor one column", () => {
    const positions = packed({ nodes: nodes(40, (i) => `f${Math.floor(i / 2)}`), edges: [] });
    const { width, height } = span(positions);
    expect(width).toBeLessThan(1700);
    expect(height).toBeGreaterThan(400);
    // The two boxes of a frame stay together.
    expect(Math.abs(positions.n0.x - positions.n1.x) + Math.abs(positions.n0.y - positions.n1.y)).toBeLessThan(250);
    expectApart(positions);
  });

  test("keeps each pair that depends on each other side by side", () => {
    const request = {
      nodes: nodes(8),
      edges: [0, 2, 4, 6].flatMap((i) => [
        { sourceId: `n${i}`, targetId: `n${i + 1}` },
        { sourceId: `n${i + 1}`, targetId: `n${i}` },
      ]),
    };
    const positions = packed(request);
    for (const i of [0, 2, 4, 6]) {
      expect(positions[`n${i}`].y).toBe(positions[`n${i + 1}`].y);
      expect(Math.abs(positions[`n${i}`].x - positions[`n${i + 1}`].x)).toBeLessThan(500);
    }
    expectApart(positions);
  });

  test("puts what has a line above what has none, however much of that there is", () => {
    // Sixty boxes make a block taller than the pair and too wide to stand beside it.
    const request = { nodes: nodes(62), edges: [{ sourceId: "n60", targetId: "n61" }] };
    const positions = packed(request);
    const loose = request.nodes.slice(0, 60).map(({ id }) => positions[id].y);
    expect(Math.max(positions.n60.y, positions.n61.y)).toBeLessThan(Math.min(...loose));
    expectApart(positions);
  });

  test("grows downward and sideways where one shelf width would make a strip", () => {
    const positions = packed({ nodes: nodes(600, (i) => `f${Math.floor(i / 3)}`), edges: [] });
    const { width, height } = span(positions);
    expect(width).toBeGreaterThan(1700);
    expect(width / height).toBeGreaterThan(1);
    expectApart(positions);
  });

  test("sets the frames of a large linked part on shelves, not side by side in one row", () => {
    const count = 30;
    const edges = Array.from({ length: count - 1 }, (_, i) => ({ sourceId: `n${i}`, targetId: `n${i + 1}` }));
    // Each box in a frame of its own, and a chain through all of them; two in one frame that depend on each other.
    const request = {
      nodes: [...nodes(count, (i) => `f${i}`), { id: "a", cluster: "pair" }, { id: "b", cluster: "pair" }],
      edges: [...edges, { sourceId: "n0", targetId: "a" }, { sourceId: "a", targetId: "b" }],
    };
    const positions = packed(request);
    const { width, height } = span(positions);
    expect(width).toBeLessThan(2000);
    expect(height).toBeGreaterThan(300);
    // What depends comes first.
    expect(positions.n0.y).toBeLessThanOrEqual(positions[`n${count - 1}`].y);
    expectApart(positions);
  });
});
