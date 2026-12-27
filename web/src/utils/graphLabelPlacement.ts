// Where each edge label sits along its curve. A label in the middle of a long edge is often under a node, which is
// drawn above the labels, so it slides to the nearest spot that is free of nodes and of other labels.
import { GRAPH_NODE_HEIGHT, GRAPH_NODE_WIDTH, type GraphPositions } from "./graphLayout";

/** Fractions of the curve to try, nearest the middle first. */
const CANDIDATES = [0.5, 0.35, 0.65, 0.25, 0.75, 0.15, 0.85];
/** The size a label is taken to be (theme.module.css `graphEdgeLabel`): the text is not measured. */
const CHARACTER_WIDTH = 6.2;
const LABEL_PADDING = 14;
const LABEL_MAX_WIDTH = 140;
const LINE_HEIGHT = 15;
const LABEL_BORDER = 4;
/** React Flow's `getBezierPath` default, for a curve that goes backwards. */
const CURVATURE = 0.25;

interface Point {
  x: number;
  y: number;
}

interface Box extends Point {
  width: number;
  height: number;
}

/** The point at [t] of the curve React Flow draws from a right-hand handle to a left-hand one (`getBezierPath`). */
export function bezierPoint(source: Point, target: Point, t: number): Point {
  const distance = target.x - source.x;
  const offset = distance >= 0 ? distance / 2 : CURVATURE * 25 * Math.sqrt(-distance);
  const u = 1 - t;
  const at = (a: number, b: number, c: number, d: number) =>
    u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  return {
    x: at(source.x, source.x + offset, target.x - offset, target.x),
    y: at(source.y, source.y, target.y, target.y),
  };
}

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/**
 * The fraction of its curve for each label, by edge key, placed in the order given. An edge with nowhere free of nodes
 * and labels takes the first spot free of nodes, and failing that the middle.
 */
export function placeLabels(
  labels: readonly { key: string; sourceId: string; targetId: string; text: string }[],
  positions: GraphPositions,
): Map<string, number> {
  const nodes: Box[] = Object.values(positions).map((p) => ({
    ...p,
    width: GRAPH_NODE_WIDTH,
    height: GRAPH_NODE_HEIGHT,
  }));
  const placed: Box[] = [];
  return new Map(
    labels.map(({ key, sourceId, targetId, text }) => {
      const from = positions[sourceId];
      const to = positions[targetId];
      const source = { x: from.x + GRAPH_NODE_WIDTH, y: from.y + GRAPH_NODE_HEIGHT / 2 };
      const target = { x: to.x, y: to.y + GRAPH_NODE_HEIGHT / 2 };
      const natural = text.length * CHARACTER_WIDTH + LABEL_PADDING;
      const width = Math.min(natural, LABEL_MAX_WIDTH);
      const height = Math.ceil(natural / LABEL_MAX_WIDTH) * LINE_HEIGHT + LABEL_BORDER;
      const boxAt = (t: number): Box => {
        const centre = bezierPoint(source, target, t);
        return { x: centre.x - width / 2, y: centre.y - height / 2, width, height };
      };
      const offNodes = CANDIDATES.filter((t) => !nodes.some((node) => overlaps(boxAt(t), node)));
      const t = offNodes.find((c) => !placed.some((other) => overlaps(boxAt(c), other))) ?? offNodes[0] ?? 0.5;
      placed.push(boxAt(t));
      return [key, t] as const;
    }),
  );
}
