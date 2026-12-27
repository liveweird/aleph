// Where each edge label sits along its curve. A label in the middle of a long edge is often under a node, which is
// drawn above the labels, so it slides to the nearest spot that is free of nodes and of other labels.
import { curvePoint, type EdgeCurve } from "./graphEdgeCurve";
import { GRAPH_NODE_HEIGHT, GRAPH_NODE_WIDTH, type GraphPositions } from "./graphLayout";

/** Fractions of the curve to try, nearest the middle first. */
const CANDIDATES = [0.5, 0.35, 0.65, 0.25, 0.75, 0.15, 0.85];
/** The size a label is taken to be (theme.module.css `graphEdgeLabel`): the text is not measured. */
const CHARACTER_WIDTH = 6.2;
const LABEL_PADDING = 14;
const LABEL_MAX_WIDTH = 140;
const LINE_HEIGHT = 15;
const LABEL_BORDER = 4;
interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

export interface PlacedLabel {
  /** The fraction of the curve it sits at. */
  at: number;
  /** What is written there: the label, or its short form. */
  text: string;
}

/**
 * Where each label sits along its curve, by key, placed in the order given. A label with nowhere free of nodes and of
 * the labels before it takes the first spot free of nodes, and failing that the middle. One with a `short` form is
 * instead written short where only that fits, and left out where nothing does.
 */
export function placeLabels(
  labels: readonly { key: string; curve: EdgeCurve; text: string; short?: string }[],
  positions: GraphPositions,
): Map<string, PlacedLabel> {
  const nodes: Box[] = Object.values(positions).map((p) => ({
    ...p,
    width: GRAPH_NODE_WIDTH,
    height: GRAPH_NODE_HEIGHT,
  }));
  const placed: Box[] = [];
  const places = new Map<string, PlacedLabel>();
  const boxAt = (curve: EdgeCurve, text: string, t: number): Box => {
    const natural = text.length * CHARACTER_WIDTH + LABEL_PADDING;
    const width = Math.min(natural, LABEL_MAX_WIDTH);
    // Words do not fill a line to its end, so a wrapped label is taken to need a little more than its length.
    const lines = natural <= LABEL_MAX_WIDTH ? 1 : Math.ceil(natural / (LABEL_MAX_WIDTH - LABEL_PADDING));
    const height = lines * LINE_HEIGHT + LABEL_BORDER;
    const centre = curvePoint(curve, t);
    return { x: centre.x - width / 2, y: centre.y - height / 2, width, height };
  };
  const offNodes = (curve: EdgeCurve, text: string) =>
    CANDIDATES.filter((t) => !nodes.some((node) => overlaps(boxAt(curve, text, t), node)));
  const free = (curve: EdgeCurve, text: string) =>
    offNodes(curve, text).find((t) => !placed.some((other) => overlaps(boxAt(curve, text, t), other)));
  const put = (key: string, curve: EdgeCurve, text: string, at: number) => {
    placed.push(boxAt(curve, text, at));
    places.set(key, { at, text });
  };
  for (const { key, curve, text, short } of labels) {
    const at = free(curve, text);
    if (at !== undefined) put(key, curve, text, at);
    else if (short === undefined) put(key, curve, text, offNodes(curve, text)[0] ?? 0.5);
    else {
      const small = free(curve, short);
      if (small !== undefined) put(key, curve, short, small);
    }
  }
  return places;
}
