// The curve of one edge, computed from where its two boxes are: it leaves and enters by the sides that face each other,
// so that an edge going backwards does not run round the picture behind the boxes.
import { GRAPH_NODE_HEIGHT, GRAPH_NODE_WIDTH } from "./graphLayout";

export interface Point {
  x: number;
  y: number;
}

/** A cubic Bézier curve. */
export interface EdgeCurve {
  from: Point;
  first: Point;
  second: Point;
  to: Point;
}

/**
 * How far from the middle each of two opposite edges runs. Enough for two labels to stand one above the other, and
 * still inside the box.
 */
export const PAIR_SHIFT = 18;

/** How far a curve between two boxes of one column swings out: more for a longer one, up to twice as much. */
const BULGE = 40;

/** The curve from the box at [source] to the box at [target] (top left corners), [shift] from the boxes' middles. */
export function edgeCurve(source: Point, target: Point, shift = 0): EdgeCurve {
  const fromY = source.y + GRAPH_NODE_HEIGHT / 2 + shift;
  const toY = target.y + GRAPH_NODE_HEIGHT / 2 + shift;
  const ahead = target.x >= source.x + GRAPH_NODE_WIDTH;
  const behind = target.x + GRAPH_NODE_WIDTH <= source.x;
  const from = { x: behind ? source.x : source.x + GRAPH_NODE_WIDTH, y: fromY };
  const to = { x: ahead ? target.x : target.x + GRAPH_NODE_WIDTH, y: toY };
  if (ahead || behind) {
    const half = (to.x - from.x) / 2;
    return { from, first: { x: from.x + half, y: fromY }, second: { x: to.x - half, y: toY }, to };
  }
  // One above the other: both ends on the right, and out to the side between them.
  const out = Math.max(from.x, to.x) + BULGE + Math.min(Math.abs(toY - fromY) / 8, BULGE);
  return { from, first: { x: out, y: fromY }, second: { x: out, y: toY }, to };
}

/** How far the middle of a curve is moved, down first, to take it past a box in its way. */
const DETOURS = [80, -80, 140, -140];
/** The room left between a line and a box it does not belong to. */
const CLEARANCE = 4;
const SAMPLES = Array.from({ length: 49 }, (_, i) => (i + 1) / 50);

/**
 * [curve], bent up or down where it would run through one of [boxes] (top left corners), which are those of neither of
 * its ends: a line through a box reads as two lines, to it and from it. Left as it is where no bend clears them all.
 */
export function aroundBoxes(curve: EdgeCurve, boxes: readonly Point[]): EdgeCurve {
  const clear = (candidate: EdgeCurve) =>
    SAMPLES.every((t) => {
      const { x, y } = curvePoint(candidate, t);
      return boxes.every(
        (box) =>
          x <= box.x - CLEARANCE || x >= box.x + GRAPH_NODE_WIDTH + CLEARANCE
          || y <= box.y - CLEARANCE || y >= box.y + GRAPH_NODE_HEIGHT + CLEARANCE,
      );
    });
  const bent = (by: number): EdgeCurve => ({
    ...curve,
    first: { x: curve.first.x, y: curve.first.y + by },
    second: { x: curve.second.x, y: curve.second.y + by },
  });
  return [curve, ...DETOURS.map(bent)].find(clear) ?? curve;
}

/** The point at [t] of the curve. */
export function curvePoint({ from, first, second, to }: EdgeCurve, t: number): Point {
  const u = 1 - t;
  const at = (a: number, b: number, c: number, d: number) =>
    u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  return { x: at(from.x, first.x, second.x, to.x), y: at(from.y, first.y, second.y, to.y) };
}

/** The curve as an SVG path. */
export function curvePath({ from, first, second, to }: EdgeCurve): string {
  return `M${from.x},${from.y} C${first.x},${first.y} ${second.x},${second.y} ${to.x},${to.y}`;
}
