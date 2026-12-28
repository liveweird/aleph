// A layout too large to read at first sight is re-packed. A layered layout of a densely connected code base is
// thousands of pixels wide and as tall, so that fitting it into the window leaves the names a few pixels high.
import {
  FIRST_VIEW,
  GRAPH_NODE_HEIGHT,
  GRAPH_NODE_WIDTH,
  LABEL_LIMIT,
  READABLE_ZOOM,
  type GraphPositions,
  type LayoutRequest,
} from "./graphLayout";

/** Between two columns: room for the lines, and where every edge is labelled for a label too. */
const COLUMN_GAP = 80;
const LABELLED_COLUMN_GAP = 160;
const ROW_GAP = 24;
/** Between two framed groups, on top of the column gap: their frames' padding, and air. */
const GROUP_GAP = 40;
/** What the frame of a group adds above its boxes. */
const FRAME_TOP = 36;

/** The elements of each frame together, in the order [positions] has them from left to right and from the top. */
function groups(request: LayoutRequest, positions: GraphPositions): string[][] {
  const members = new Map<string | undefined, string[]>();
  for (const { id, cluster } of request.nodes) members.set(cluster, [...(members.get(cluster) ?? []), id]);
  const meanX = (ids: string[]) => ids.reduce((sum, id) => sum + positions[id].x, 0) / ids.length;
  return [...members.values()]
    .map((ids) => [...ids].sort((a, b) => positions[a].x - positions[b].x || positions[a].y - positions[b].y))
    .sort((a, b) => meanX(a) - meanX(b));
}

/** How large the grid is with [rows] boxes to a column. */
function size(sizes: number[], rows: number, gap: number): { width: number; height: number } {
  const columns = sizes.reduce((sum, count) => sum + Math.ceil(count / rows), 0);
  const tallest = Math.min(rows, Math.max(...sizes));
  return {
    width: columns * GRAPH_NODE_WIDTH + (columns - 1) * gap + (sizes.length - 1) * GROUP_GAP,
    height: tallest * GRAPH_NODE_HEIGHT + (tallest - 1) * ROW_GAP + (sizes.length > 1 ? FRAME_TOP : 0),
  };
}

/** The boxes to a column that shows the whole grid largest. */
function bestRows(sizes: number[], gap: number): number {
  let best = 1;
  let bestZoom = 0;
  for (let rows = 1; rows <= Math.max(...sizes); rows += 1) {
    const { width, height } = size(sizes, rows, gap);
    const zoom = Math.min(FIRST_VIEW.width / width, FIRST_VIEW.height / height);
    if (zoom > bestZoom) [best, bestZoom] = [rows, zoom];
  }
  return best;
}

/** Whether the whole of [positions] can be read in the first view. */
export function readable(positions: GraphPositions): boolean {
  const all = Object.values(positions);
  const span = (values: number[], box: number) => Math.max(...values) - Math.min(...values) + box;
  return (
    span(all.map((p) => p.x), GRAPH_NODE_WIDTH) * READABLE_ZOOM <= FIRST_VIEW.width &&
    span(all.map((p) => p.y), GRAPH_NODE_HEIGHT) * READABLE_ZOOM <= FIRST_VIEW.height
  );
}

/**
 * [positions] as they are where they can be read in one view; else the same elements in a grid. The grid keeps each
 * frame's elements together and reads column by column in the layout's left-to-right order, so that what depends stays
 * on the left of what it depends on, as far as that order had it.
 */
export function wrapWide(request: LayoutRequest, positions: GraphPositions): GraphPositions {
  if (request.nodes.length === 0 || readable(positions)) return positions;
  const gap = request.edges.length <= LABEL_LIMIT ? LABELLED_COLUMN_GAP : COLUMN_GAP;
  const framed = groups(request, positions);
  const rows = bestRows(
    framed.map((ids) => ids.length),
    gap,
  );
  const wrapped: GraphPositions = {};
  let left = 0;
  for (const ids of framed) {
    ids.forEach((id, index) => {
      wrapped[id] = {
        x: left + Math.floor(index / rows) * (GRAPH_NODE_WIDTH + gap),
        y: (index % rows) * (GRAPH_NODE_HEIGHT + ROW_GAP),
      };
    });
    left += Math.ceil(ids.length / rows) * (GRAPH_NODE_WIDTH + gap) + GROUP_GAP;
  }
  return wrapped;
}
