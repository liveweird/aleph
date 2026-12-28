// The layout of a query's picture. Such a picture is mostly many small groups that have nothing to do with one another:
// pairs that depend on each other, or elements with no line at all. One layered layout puts those in one column or one
// row; here each group is laid out by itself and the groups are set on shelves, to be read from the top left. So are the
// frames of a group that is too large to be read as one layered picture: side by side they would be a long row.
import {
  FIRST_VIEW,
  GRAPH_NODE_HEIGHT,
  GRAPH_NODE_WIDTH,
  READABLE_ZOOM,
  type GraphPositions,
  type LayoutRequest,
} from "./graphLayout";
import { readable, wrapWide } from "./graphWrap";

/** Between two groups. */
const GAP = 40;
/** Between two frames that lines run between. */
const LINKED_GAP = 80;
/** Between two boxes of a group that has no line. */
const BOX_GAP = 24;
/** What a frame adds round its boxes, and above them for its name. */
const FRAME_SIDE = 16;
const FRAME_TOP = 36;

// Functions, not constants: `graphLayout.ts` imports this file, so its numbers are not there yet as this one loads.
/** The width that is read without scrolling sideways. */
const readableWidth = () => FIRST_VIEW.width / READABLE_ZOOM;
/** The columns of boxes that fit it. */
const mostColumns = () => Math.floor((readableWidth() + BOX_GAP) / (GRAPH_NODE_WIDTH + BOX_GAP));

interface Group {
  request: LayoutRequest;
  positions: GraphPositions;
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * The parts of [request] that nothing joins, neither a line nor a frame. What has neither is one part, so that such
 * boxes stand together.
 */
function parts(request: LayoutRequest): LayoutRequest[] {
  const joined = new Map<string, string>();
  const root = (key: string): string => {
    const next = joined.get(key);
    if (next === undefined || next === key) return key;
    const last = root(next);
    joined.set(key, last);
    return last;
  };
  const join = (a: string, b: string) => joined.set(root(a), root(b));
  const node = (id: string) => `node ${id}`;
  for (const { id, cluster } of request.nodes) {
    if (cluster !== undefined) join(node(id), `frame ${cluster}`);
  }
  for (const { sourceId, targetId } of request.edges) join(node(sourceId), node(targetId));
  const linked = new Set(request.edges.flatMap(({ sourceId, targetId }) => [sourceId, targetId]));
  const found = new Map<string, LayoutRequest>();
  for (const one of request.nodes) {
    const key = one.cluster === undefined && !linked.has(one.id) ? "loose" : root(node(one.id));
    const part = found.get(key) ?? { nodes: [], edges: [], options: request.options };
    part.nodes.push(one);
    found.set(key, part);
  }
  for (const edge of request.edges) found.get(root(node(edge.sourceId)))!.edges.push(edge);
  return [...found.values()];
}

/** Boxes without a line, row by row in the order given: a block that is wider than high. */
function block({ nodes }: LayoutRequest): GraphPositions {
  const columns = Math.min(mostColumns(), Math.ceil(nodes.length / Math.ceil(Math.sqrt(2 * nodes.length))));
  return Object.fromEntries(
    nodes.map(({ id }, index) => [
      id,
      {
        x: (index % columns) * (GRAPH_NODE_WIDTH + BOX_GAP),
        y: Math.floor(index / columns) * (GRAPH_NODE_HEIGHT + BOX_GAP),
      },
    ]),
  );
}

function measured(request: LayoutRequest, positions: GraphPositions): Group {
  const all = request.nodes.map(({ id }) => positions[id]);
  const framed = request.nodes.some((node) => node.cluster !== undefined);
  const side = framed ? FRAME_SIDE : 0;
  const above = framed ? FRAME_TOP : 0;
  const left = Math.min(...all.map((p) => p.x)) - side;
  const top = Math.min(...all.map((p) => p.y)) - above;
  return {
    request,
    positions,
    left,
    top,
    width: Math.max(...all.map((p) => p.x)) + GRAPH_NODE_WIDTH + side - left,
    height: Math.max(...all.map((p) => p.y)) + GRAPH_NODE_HEIGHT + side - top,
  };
}

/** [groups] side by side in the order given, and on a shelf below where the one before is full. */
function shelved(groups: readonly Group[], gap: number): GraphPositions {
  const area = groups.reduce((sum, group) => sum + (group.width + gap) * (group.height + gap), 0);
  const widest = Math.max(...groups.map((group) => group.width));
  const shelf = Math.max(readableWidth(), widest, Math.sqrt((area * FIRST_VIEW.width) / FIRST_VIEW.height));
  const placed: GraphPositions = {};
  let x = 0;
  let y = 0;
  let tallest = 0;
  for (const group of groups) {
    if (x > 0 && x + group.width > shelf) {
      x = 0;
      y += tallest + gap;
      tallest = 0;
    }
    for (const { id } of group.request.nodes) {
      placed[id] = { x: x + group.positions[id].x - group.left, y: y + group.positions[id].y - group.top };
    }
    x += group.width + gap;
    tallest = Math.max(tallest, group.height);
  }
  return placed;
}

/** The boxes of each frame of [part] with the lines among them, those without a frame together. */
function byFrame(part: LayoutRequest): LayoutRequest[] {
  const frames = new Map<string | undefined, LayoutRequest>();
  const frameOf = new Map<string, string | undefined>();
  for (const node of part.nodes) {
    const frame = frames.get(node.cluster) ?? { nodes: [], edges: [], options: part.options };
    frame.nodes.push(node);
    frames.set(node.cluster, frame);
    frameOf.set(node.id, node.cluster);
  }
  for (const edge of part.edges) {
    const cluster = frameOf.get(edge.sourceId);
    if (cluster === frameOf.get(edge.targetId)) frames.get(cluster)!.edges.push(edge);
  }
  return [...frames.values()];
}

/**
 * A part that has lines. As one layered picture where that can be read, or where it is one frame; else its frames on
 * shelves, in the order the layered picture has them from left to right, so that what depends tends to come first.
 */
function linked(part: LayoutRequest, lay: (part: LayoutRequest) => GraphPositions): GraphPositions {
  const layered = lay(part);
  const frames = byFrame(part);
  if (frames.length === 1 || readable(layered)) return wrapWide(part, layered);
  const meanX = ({ nodes }: LayoutRequest) => nodes.reduce((sum, { id }) => sum + layered[id].x, 0) / nodes.length;
  const groups = frames
    .sort((a, b) => meanX(a) - meanX(b))
    .map((frame) => measured(frame, frame.edges.length > 0 ? wrapWide(frame, lay(frame)) : block(frame)));
  return shelved(groups, LINKED_GAP);
}

/**
 * [request] laid out part by part ([lay] is one layered run) and set on shelves: those with lines first, the tallest
 * before the others. A shelf is as wide as can be read, and wider where there is so much that the whole would be a strip.
 */
export function packedPositions(request: LayoutRequest, lay: (part: LayoutRequest) => GraphPositions): GraphPositions {
  if (request.nodes.length === 0) return {};
  const groups = parts(request)
    .map((part) => measured(part, part.edges.length > 0 ? linked(part, lay) : block(part)))
    .sort(
      (a, b) =>
        Number(a.request.edges.length === 0) - Number(b.request.edges.length === 0) ||
        b.height - a.height ||
        b.width - a.width,
    );
  return shelved(groups, GAP);
}
