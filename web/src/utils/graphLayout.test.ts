import dagre from "@dagrejs/dagre";
import { afterEach, describe, expect, test, vi } from "vitest";
import crashGraph from "../test/layoutCrashGraph.json";
import { element } from "../test/graph";
import {
  clusterFrames,
  framesInView,
  GRAPH_NODE_HEIGHT,
  GRAPH_NODE_WIDTH,
  isVirtualized,
  LARGE_GRAPH_NODES,
  layoutOptions,
  layoutPositions,
  type ClusterFrame,
  type GraphPositions,
  type LaidOutNode,
  type LayoutRequest,
} from "./graphLayout";
import type { GraphElement } from "./graphModel";

function laidOut(request: LayoutRequest, positions: GraphPositions): LaidOutNode<GraphElement>[] {
  return request.nodes.map((n) => ({
    id: n.id,
    position: positions[n.id],
    data: { element: element(n.id, n.cluster ? { parent: { id: n.cluster, name: n.cluster } } : {}) },
  }));
}

const framesOf = (request: LayoutRequest, positions: GraphPositions) =>
  clusterFrames(laidOut(request, positions), (e) => e.parent?.id);

function overlapping(frames: ClusterFrame[]): string[] {
  return frames.flatMap((a, i) =>
    frames
      .slice(i + 1)
      .filter((b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height)
      .map((b) => `${a.key} / ${b.key}`),
  );
}

describe("layoutPositions", () => {
  test("places every node, left to right along the edges", () => {
    const positions = layoutPositions({
      nodes: [{ id: "a" }, { id: "b" }, { id: "c" }],
      edges: [{ sourceId: "a", targetId: "b" }, { sourceId: "b", targetId: "c" }],
    });

    expect(positions.a.x).toBeLessThan(positions.b.x);
    expect(positions.b.x).toBeLessThan(positions.c.x);
  });

  test("clumps the members of a parent, so that the frames do not overlap", () => {
    const request: LayoutRequest = {
      nodes: ["a1", "b1", "a2", "b2", "a3", "b3", "alone"].map((id) =>
        id === "alone" ? { id } : { id, cluster: id[0] },
      ),
      edges: [
        { sourceId: "a1", targetId: "b1" },
        { sourceId: "a2", targetId: "b2" },
        { sourceId: "a3", targetId: "alone" },
      ],
    };
    const positions = layoutPositions(request);
    const frames = framesOf(request, positions);

    expect(frames.map((f) => f.key)).toEqual(["a", "b"]);
    expect(overlapping(frames)).toEqual([]);
    expect(Object.keys(positions)).toHaveLength(7);
  });

  test("keeps the plain layout when one parent holds everything", () => {
    const layout = vi.spyOn(dagre, "layout");
    layoutPositions({ nodes: [{ id: "a", cluster: "p" }, { id: "b", cluster: "p" }], edges: [] });

    expect(layout.mock.calls[0][0].isCompound()).toBe(false);
    layout.mockRestore();
  });

  test("its own group ids collide with no element id", () => {
    const positions = layoutPositions({
      nodes: [{ id: "__aleph_layout_cluster_0", cluster: "a" }, { id: "x", cluster: "b" }],
      edges: [{ sourceId: "__aleph_layout_cluster_0", targetId: "x" }],
    });

    expect(Object.keys(positions)).toEqual(["__aleph_layout_cluster_0", "x"]);
    expect(Number.isFinite(positions.__aleph_layout_cluster_0.x)).toBe(true);
  });
});

describe("layoutPositions when dagre crashes", () => {
  // Found by random search: dagre 3.1.5 throws on this small compound graph (dagrejs/dagre#537).
  const CRASHING: LayoutRequest = { ...crashGraph, options: layoutOptions(crashGraph.nodes.length, false) };

  afterEach(() => vi.restoreAllMocks());

  test("a graph dagre throws on is laid out on the first retry, every node placed and no frames overlapping", () => {
    const layout = vi.spyOn(dagre, "layout");
    const positions = layoutPositions(CRASHING);

    // The first run really threw. If a dagre upgrade makes this fail, look for another crashing graph before
    // concluding that the bug is fixed and the retries can go.
    expect(layout.mock.results.map((r) => r.type)).toEqual(["throw", "return"]);
    expect(Object.keys(positions)).toHaveLength(CRASHING.nodes.length);
    expect(Object.values(positions).every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
    expect(overlapping(framesOf(CRASHING, positions))).toEqual([]);
  });

  test("crossing reduction is given up only as the last retry", () => {
    const real = dagre.layout;
    const layout = vi.spyOn(dagre, "layout").mockImplementation((g, options) => {
      if (!options?.disableOptimalOrderHeuristic) throw new Error("dagre crashed");
      return real(g, options);
    });

    expect(Object.keys(layoutPositions(CRASHING))).toHaveLength(CRASHING.nodes.length);
    expect(layout.mock.results.map((r) => r.type)).toEqual(["throw", "throw", "throw", "throw", "return"]);
  });

  test("slow retries are skipped for the one that always answers", () => {
    const real = dagre.layout;
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const layout = vi.spyOn(dagre, "layout").mockImplementation((g, options) => {
      now += 5_000;
      if (!options?.disableOptimalOrderHeuristic) throw new Error("dagre crashed");
      return real(g, options);
    });

    expect(Object.keys(layoutPositions(CRASHING))).toHaveLength(CRASHING.nodes.length);
    // 5 s for the first run, 10 s after the first retry: past the budget, straight to the last one.
    expect(layout.mock.results.map((r) => r.type)).toEqual(["throw", "throw", "return"]);
  });

  test("when every run throws, the first error is reported", () => {
    let run = 0;
    vi.spyOn(dagre, "layout").mockImplementation(() => {
      throw new Error(`run ${++run}`);
    });

    expect(() => layoutPositions(CRASHING)).toThrow("run 1");
    expect(run).toBe(5);
  });

  test("a request that already skips crossing reduction is not retried", () => {
    const layout = vi.spyOn(dagre, "layout").mockImplementation(() => {
      throw new Error("too large");
    });

    expect(() => layoutPositions({ ...CRASHING, options: layoutOptions(LARGE_GRAPH_NODES + 1, true) })).toThrow(
      "too large",
    );
    expect(layout).toHaveBeenCalledTimes(1);
  });
});

describe("layoutPositions when dagre overflows the stack", () => {
  const request: LayoutRequest = {
    nodes: ["a", "b", "c", "d", "e"].map((id) => ({ id })),
    edges: ["b", "c", "d", "e"].map((targetId) => ({ sourceId: "a", targetId })),
    options: layoutOptions(LARGE_GRAPH_NODES + 1, true),
  };
  const overflow = () => new RangeError("Maximum call stack size exceeded");

  afterEach(() => vi.restoreAllMocks());

  test("halves the edges, keeping the first ones, until the layout fits", () => {
    const real = dagre.layout;
    const tried: number[] = [];
    vi.spyOn(dagre, "layout").mockImplementation((g, options) => {
      tried.push(g.edgeCount());
      if (g.edgeCount() > 1) throw overflow();
      return real(g, options);
    });

    expect(Object.keys(layoutPositions(request))).toHaveLength(5);
    expect(tried).toEqual([4, 2, 1]);
  });

  test("gives up only when it overflows without any edge, or fails some other way", () => {
    const layout = vi.spyOn(dagre, "layout").mockImplementation(() => {
      throw overflow();
    });
    expect(() => layoutPositions(request)).toThrow(RangeError);
    expect(layout).toHaveBeenCalledTimes(4);

    layout.mockReset().mockImplementationOnce(() => {
      throw overflow();
    });
    layout.mockImplementation(() => {
      throw new Error("something else");
    });
    expect(() => layoutPositions(request)).toThrow("something else");
    expect(layout).toHaveBeenCalledTimes(2);
  });
});

describe("clusterFrames", () => {
  const request: LayoutRequest = { nodes: [{ id: "a", cluster: "p" }, { id: "b", cluster: "p" }], edges: [] };
  const positions = { a: { x: 0, y: 0 }, b: { x: 300, y: 100 } };
  const nodes = laidOut(request, positions);

  test("encloses its members, with room for the label", () => {
    const [frame] = clusterFrames(nodes, (e) => e.parent?.id, { includeSingle: true });

    expect(frame).toEqual({
      key: "p",
      label: "p",
      x: -16,
      y: -36,
      width: 300 + GRAPH_NODE_WIDTH + 32,
      height: 100 + GRAPH_NODE_HEIGHT + 52,
    });
  });

  test("draws no lone frame unless asked, and none without parents", () => {
    expect(clusterFrames(nodes, (e) => e.parent?.id)).toEqual([]);
    expect(clusterFrames(nodes, () => undefined, { includeSingle: true })).toEqual([]);
  });
});

describe("isVirtualized", () => {
  test("only above the large-graph limit", () => {
    expect(isVirtualized(LARGE_GRAPH_NODES)).toBe(false);
    expect(isVirtualized(LARGE_GRAPH_NODES + 1)).toBe(true);
  });
});

describe("layoutOptions", () => {
  test("always ranks with tight-tree, and drops the crossing heuristic only for Show everything above the gate", () => {
    expect(layoutOptions(10, false)).toEqual({ ranker: "tight-tree", disableOptimalOrderHeuristic: false });
    expect(layoutOptions(10, true)).toEqual({ ranker: "tight-tree", disableOptimalOrderHeuristic: false });
    expect(layoutOptions(LARGE_GRAPH_NODES + 1, false).disableOptimalOrderHeuristic).toBe(false);
    expect(layoutOptions(LARGE_GRAPH_NODES + 1, true).disableOptimalOrderHeuristic).toBe(true);
  });
});

describe("framesInView", () => {
  const frame = (key: string, x: number, y: number, width = 100, height = 100) => ({
    key,
    label: key,
    x,
    y,
    width,
    height,
  });
  const frames = [frame("near", 0, 0), frame("far", 10_000, 10_000), frame("around", -5_000, -5_000, 20_000, 20_000)];

  test("keeps the frames in view, with half a screen of margin, and those around the view", () => {
    // A 1,000 x 500 canvas at zoom 1 shows flow (0,0)-(1000,500): with margin (-500,-250)-(1500,750).
    expect(framesInView(frames, [0, 0, 1], 1000, 500).map((f) => f.key)).toEqual(["near", "around"]);
    expect(framesInView([frame("margin", 1_400, 700)], [0, 0, 1], 1000, 500)).toHaveLength(1);
    expect(framesInView([frame("beyond", 1_600, 0)], [0, 0, 1], 1000, 500)).toHaveLength(0);
  });

  test("follows the pan and the zoom", () => {
    // Panned so that flow (10000,10000) is the top-left corner at zoom 0.1: 10,000 x 5,000 of flow.
    expect(framesInView(frames, [-1_000, -1_000, 0.1], 1000, 500).map((f) => f.key)).toEqual(["far", "around"]);
  });

  test("keeps every frame before the canvas is measured", () => {
    expect(framesInView(frames, [0, 0, 1], 0, 0)).toBe(frames);
  });
});
