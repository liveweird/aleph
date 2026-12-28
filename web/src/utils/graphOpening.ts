// Where a new picture opens: whole, unless it would be too small to read.
import { GRAPH_NODE_HEIGHT, GRAPH_NODE_WIDTH, type GraphPositions } from "./graphLayout";
import type { DrawnDependency } from "./graphModel";

/** The room a fitted picture leaves around itself (`GraphCanvas`). */
const PADDING = 40;

/**
 * The centre to open on at [zoom], or `undefined` where all of [positions] fits [box] at that zoom or above, or the box
 * has no size yet. It is the element with the most dependencies, or with [fromStart] the top left corner of a picture
 * that is read from there, moved so far inwards that the view does not show emptiness beside the picture.
 */
export function openingView(
  positions: GraphPositions,
  dependencies: readonly DrawnDependency[],
  box: { width: number; height: number },
  zoom: number,
  fromStart = false,
): { x: number; y: number } | undefined {
  const ids = Object.keys(positions);
  if (box.width <= 0 || box.height <= 0 || ids.length === 0) return undefined;
  const xs = ids.map((id) => positions[id].x);
  const ys = ids.map((id) => positions[id].y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const right = Math.max(...xs) + GRAPH_NODE_WIDTH;
  const bottom = Math.max(...ys) + GRAPH_NODE_HEIGHT;
  if ((right - left) * zoom <= box.width - 2 * PADDING && (bottom - top) * zoom <= box.height - 2 * PADDING) {
    return undefined;
  }
  const weight = new Map<string, number>();
  for (const { sourceId, targetId, counted } of dependencies) {
    weight.set(sourceId, (weight.get(sourceId) ?? 0) + counted);
    weight.set(targetId, (weight.get(targetId) ?? 0) + counted);
  }
  const most = ids.reduce((best, id) => ((weight.get(id) ?? 0) > (weight.get(best) ?? 0) ? id : best));
  const at = fromStart
    ? { x: left, y: top }
    : { x: positions[most].x + GRAPH_NODE_WIDTH / 2, y: positions[most].y + GRAPH_NODE_HEIGHT / 2 };
  // Half of what the view shows, in the picture's own measure.
  const inwards = (value: number, from: number, to: number, half: number) =>
    to - from <= 2 * half ? (from + to) / 2 : Math.min(Math.max(value, from + half), to - half);
  return {
    x: inwards(at.x, left, right, (box.width / 2 - PADDING) / zoom),
    y: inwards(at.y, top, bottom, (box.height / 2 - PADDING) / zoom),
  };
}
