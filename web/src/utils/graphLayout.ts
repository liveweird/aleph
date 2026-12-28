import dagre from "@dagrejs/dagre";
import type { Node } from "@xyflow/react";
import { packedPositions } from "./graphPack";
import { wrapWide } from "./graphWrap";

/**
 * The layout half of the graph canvas, ported from Toadie and trimmed to what Aleph draws: the dagre left-to-right
 * layout with its retries, the large-graph numbers and the cluster frames. What an element or an edge means is in
 * `graphModel.ts`; the rules behind the numbers are in `.claude/docs/web/graph.md`.
 */

// Fixed footprint for layout; the custom node caps itself to the same box.
export const GRAPH_NODE_WIDTH = 200;
export const GRAPH_NODE_HEIGHT = 56;

/** A React Flow node carrying [N] as its `element`. */
export type LaidOutNode<N> = Node<{ element: N } & Record<string, unknown>>;

/** What the layout needs of an edge. */
interface LayoutEdge {
  sourceId: string;
  targetId: string;
}

/** Top-left positions by node id. */
export type GraphPositions = Record<string, { x: number; y: number }>;

/** The dagre knobs [layoutOptions] chooses; both default to dagre's own. */
export interface LayoutOptions {
  ranker?: "network-simplex" | "tight-tree";
  disableOptimalOrderHeuristic?: boolean;
  /** Lay out what nothing joins part by part, and set the parts on shelves (`graphPack.ts`). */
  packed?: boolean;
}

/**
 * The drawn-node count above which the canvas stops laying out on its own and asks first (the large-graph gate,
 * `graphGate.ts`). Also the number of elements the graph page asks the server for.
 */
export const LARGE_GRAPH_NODES = 300;

/** Up to this many edges every one is labelled; above it only those of the selection, if they are no more than this. */
export const LABEL_LIMIT = 40;

/** The zoom at which a name, 14 px in its box, is 9 px on screen: the least the first view shows. */
export const READABLE_ZOOM = 0.65;

/** What the canvas has for the picture at 1440 x 900, inside its padding: what a layout is judged and wrapped by. */
export const FIRST_VIEW = { width: 1090, height: 540 };

/** The canvas's minimum zoom. React Flow's own 0.5 would silently clamp `fitView` on a wide or tall layout. */
export const GRAPH_MIN_ZOOM = 0.05;

/**
 * Whether a canvas drawing [drawnNodes] nodes is VIRTUALIZED: React Flow then mounts only the nodes and edges in view.
 * Do not pair it with declared node sizes: see `.claude/docs/web/graph.md`.
 */
export function isVirtualized(drawnNodes: number): boolean {
  return drawnNodes > LARGE_GRAPH_NODES;
}

/**
 * The dagre options for a canvas drawing [drawnNodes] nodes. The ranker is always `tight-tree`: the default network
 * simplex is sensitive to insertion order and can take minutes where `tight-tree` takes seconds. The optimal-order
 * crossing heuristic is dropped only for "Show everything" above the large-graph gate.
 */
export function layoutOptions(drawnNodes: number, showAll: boolean, packed = false): LayoutOptions {
  const layered = { ranker: "tight-tree", disableOptimalOrderHeuristic: showAll && drawnNodes > LARGE_GRAPH_NODES } as const;
  return packed ? { ...layered, packed } : layered;
}

/** Everything the dagre call needs, as plain data: it crosses the `postMessage` boundary to the layout worker. */
export interface LayoutRequest {
  nodes: { id: string; cluster?: string }[];
  edges: LayoutEdge[];
  options?: LayoutOptions;
}

/**
 * One dagre run: [LayoutRequest] to each node's TOP-LEFT position by id. It can THROW on a valid graph, so everything
 * but [layoutPositions] calls that instead.
 *
 * With two or more cluster keys, or one key plus unclustered nodes, the layout runs as a COMPOUND dagre graph, one
 * cluster per key, so members come out clumped instead of scattered through the ranks, which is what makes
 * [clusterFrames] worth drawing. One cluster holding every node groups nothing and keeps the plain layout.
 *
 * Two dagre details are load-bearing. The graph must be built `{ compound: true }`, and each cluster needs an explicit
 * `setNode(id, {})`: `setParent` creates the node with no label, and dagre skips label-less nodes. Never set `rankdir`
 * on a cluster: that switches dagre to a different and far less exercised algorithm.
 */
function runDagre(request: LayoutRequest): GraphPositions {
  const keys = [...new Set(request.nodes.flatMap((n) => (n.cluster === undefined ? [] : [n.cluster])))]
    .sort((a, b) => a.localeCompare(b));
  const grouped = keys.length > 1 || (keys.length === 1 && request.nodes.some((n) => n.cluster === undefined));
  const g = new dagre.graphlib.Graph({ compound: grouped });
  // Clustering needs room for the frame chrome between neighbouring clusters: dagre's cluster gap comes out at
  // nodesep + 40, and a frame costs FRAME_PADDING below plus FRAME_PADDING + FRAME_HEADER above.
  g.setGraph({
    rankdir: "LR",
    nodesep: grouped ? 36 : 24,
    // Wide enough for an edge label between two columns (theme.module.css `graphEdgeLabel`).
    ranksep: 160,
    // dagre reads the ranker from the GRAPH label (not from layout()'s options).
    ...(request.options?.ranker ? { ranker: request.options.ranker } : {}),
  });
  g.setDefaultEdgeLabel(() => ({}));
  // Cluster ids are dagre-only nodes, allocated against the request's ids: ids and cluster keys come from the server,
  // so no prefix is collision-proof on its own.
  const clusterNodeIds = new Map<string, string>();
  if (grouped) {
    const occupied = new Set(request.nodes.map((node) => node.id));
    let sequence = 0;
    for (const key of keys) {
      let id: string;
      do id = `__aleph_layout_cluster_${sequence++}`; while (occupied.has(id));
      occupied.add(id);
      clusterNodeIds.set(key, id);
      g.setNode(id, {});
    }
  }
  for (const n of request.nodes) {
    g.setNode(n.id, { width: GRAPH_NODE_WIDTH, height: GRAPH_NODE_HEIGHT });
    const parentId = n.cluster === undefined ? undefined : clusterNodeIds.get(n.cluster);
    if (parentId) g.setParent(n.id, parentId);
  }
  for (const e of request.edges) g.setEdge(e.sourceId, e.targetId);
  dagre.layout(g, request.options?.disableOptimalOrderHeuristic ? { disableOptimalOrderHeuristic: true } : undefined);

  const positions: GraphPositions = {};
  for (const n of request.nodes) {
    const pos = g.node(n.id);
    positions[n.id] = { x: pos.x - GRAPH_NODE_WIDTH / 2, y: pos.y - GRAPH_NODE_HEIGHT / 2 };
  }
  return positions;
}

/**
 * The other ways to ask dagre for the SAME graph, tried in order when a run throws. dagre's
 * crossing-reduction step can contradict itself on a compound graph with many edges between its
 * clusters, lose nodes and throw "Not possible to find intersection inside of the rectangle"
 * (dagrejs/dagre#537, still open on 2026-12-19; seen on 3.1.4 and 3.1.5). Whether it does depends on the ranks and on insertion
 * order, so another ranker or edge order usually gets through with the frames intact. Only the
 * last entry cannot hit it, because it skips that step: it always answers, but its frames overlap
 * badly, so it must stay last.
 *
 * Measured on sample graphs: a retry takes 0.1-0.25 s at 75 nodes and 1-2.3 s at 300, the most the
 * large-graph gate lets through.
 */
const LAYOUT_RETRIES: readonly ((request: LayoutRequest) => LayoutRequest)[] = [
  (r) => ({ ...r, options: { ...r.options, ranker: "network-simplex" } }),
  (r) => ({ ...r, edges: [...r.edges].reverse() }),
  (r) => ({ ...r, edges: [...r.edges].reverse(), options: { ...r.options, ranker: "network-simplex" } }),
  (r) => ({ ...r, options: { ...r.options, disableOptimalOrderHeuristic: true } }),
];

/** Past this, the remaining retries are skipped for the last one, which always answers — well inside
 *  the layout worker's 30 s deadline, where running out of time would hide it. */
const LAYOUT_RETRY_BUDGET_MS = 8_000;

/** The layout as the canvas takes it: dagre's, re-packed where it is too large to read (`graphWrap.ts`). */
export function layoutPositions(request: LayoutRequest): GraphPositions {
  if (request.options?.packed) return packedPositions(request, layeredPositions);
  return wrapWide(request, layeredPositions(request));
}

/**
 * The layered layout: [LayoutRequest] to each node's TOP-LEFT position by id. Pure and synchronous: the worker and the
 * no-Worker fallback run exactly this. A dagre run that throws is retried through [LAYOUT_RETRIES]; a graph that lays
 * out the first time is never touched by them. A request that already skips crossing reduction ("Show everything"
 * above the large-graph gate) is not retried: the known crash cannot happen there, and `network-simplex` on a graph
 * that size takes minutes. A stack overflow is another matter: see [layoutThinned].
 */
function layeredPositions(request: LayoutRequest): GraphPositions {
  const started = performance.now();
  try {
    return runDagre(request);
  } catch (error) {
    if (error instanceof RangeError) return layoutThinned(request);
    if (request.options?.disableOptimalOrderHeuristic) throw error;
    for (const [i, variant] of LAYOUT_RETRIES.entries()) {
      const last = i === LAYOUT_RETRIES.length - 1;
      if (!last && performance.now() - started > LAYOUT_RETRY_BUDGET_MS) continue;
      try {
        return runDagre(variant(request));
      } catch {
        // The next variant; when all fail, the FIRST error is the one worth reporting.
      }
    }
    throw error;
  }
}

/**
 * dagre 3.1.5 spreads one value per node into `Math.max`, the dummy nodes of long edges included, which overflows a
 * worker's stack on a dense graph. The overflow depends on how many edges there are and how far they reach, so the
 * layout is run again on the first half of them (they come heaviest first) until it fits. Every edge is still drawn;
 * the lightest only stop having a say in where the elements go.
 */
function layoutThinned(request: LayoutRequest): GraphPositions {
  for (let kept = Math.floor(request.edges.length / 2); ; kept = Math.floor(kept / 2)) {
    try {
      return runDagre({ ...request, edges: request.edges.slice(0, kept) });
    } catch (error) {
      // With no edge left there is nothing more to give up.
      if (!(error instanceof RangeError) || kept === 0) throw error;
    }
  }
}

/** One cluster's frame: a rectangle in canvas coordinates, plus its label. */
export interface ClusterFrame {
  key: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

// Frame chrome. Every pixel here has to be paid for by the layout's cluster gap above (the nodesep note).
/** Breathing room between a frame's edge and its outermost members. */
const FRAME_PADDING = 16;
/** The strip above the members that carries the cluster's label. */
const FRAME_HEADER = 20;

/**
 * The [frames] a viewport shows: [transform] is React Flow's `[x, y, zoom]`, [width] x [height]
 * the canvas in screen pixels. A frame that only CONTAINS the viewport still counts (its fill
 * is what is on screen). Half a screen of margin on every side keeps a pan from showing a frame
 * a moment late. Before the canvas is measured (no size yet) every frame is kept.
 */
export function framesInView(
  frames: ClusterFrame[],
  transform: readonly [number, number, number],
  width: number,
  height: number,
): ClusterFrame[] {
  const [tx, ty, zoom] = transform;
  if (width <= 0 || height <= 0 || zoom <= 0) return frames;
  const left = (-tx - width / 2) / zoom;
  const top = (-ty - height / 2) / zoom;
  const right = left + (width * 2) / zoom;
  const bottom = top + (height * 2) / zoom;
  return frames.filter((f) => f.x < right && f.x + f.width > left && f.y < bottom && f.y + f.height > top);
}

/**
 * The frames behind [nodes], one per cluster key, sized to the members' positions. The label defaults to the key; a
 * caller with a better one maps over the result. Fewer than two clusters draws no frame, since a lone frame round the
 * whole canvas states nothing, unless the caller opts in because some nodes are outside it.
 */
export function clusterFrames<N>(
  nodes: readonly LaidOutNode<N>[],
  keyOf: (element: N) => string | undefined,
  options: { includeSingle?: boolean } = {},
): ClusterFrame[] {
  const byKey = new Map<string, LaidOutNode<N>[]>();
  for (const n of nodes) {
    const key = keyOf(n.data.element);
    if (key === undefined) continue;
    const members = byKey.get(key);
    if (members) members.push(n);
    else byKey.set(key, [n]);
  }
  if (byKey.size === 0 || (byKey.size < 2 && !options.includeSingle)) return [];

  return [...byKey.entries()]
    .map(([key, members]) => {
      const left = Math.min(...members.map((n) => n.position.x));
      const top = Math.min(...members.map((n) => n.position.y));
      const right = Math.max(...members.map((n) => n.position.x)) + GRAPH_NODE_WIDTH;
      const bottom = Math.max(...members.map((n) => n.position.y)) + GRAPH_NODE_HEIGHT;
      return {
        key,
        label: key,
        x: left - FRAME_PADDING,
        y: top - FRAME_PADDING - FRAME_HEADER,
        width: right - left + FRAME_PADDING * 2,
        height: bottom - top + FRAME_PADDING * 2 + FRAME_HEADER,
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}
