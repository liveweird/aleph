// How an edge is drawn. The canvas and its legend both read these, so the legend cannot drift.
import type { Certainty } from "./graphModel";

const DASHES: Record<Certainty, string | undefined> = { EXACT: undefined, CONTAINER: "1 5", CANDIDATE: "9 6" };

export function certaintyDash(certainty: Certainty): string | undefined {
  return DASHES[certainty];
}

export function edgeStroke(highlighted: boolean): string {
  return highlighted ? "var(--aleph-accent-ink)" : "var(--aleph-graph-line)";
}

/**
 * How heavy an edge is among those drawn, up to 1 for the heaviest: the logarithm of its count against theirs, squared,
 * so that the few heavy ones stand out and the many light ones stay behind the boxes.
 */
export function edgeWeight(total: number, heaviest: number): number {
  return (Math.log1p(total) / Math.log1p(heaviest)) ** 2;
}

export function edgeWidth(weight: number, highlighted: boolean): number {
  return 0.75 + 2.25 * weight + (highlighted ? 1 : 0);
}

/** Where the arrow head is as large as on the canvas; a selection's is larger. */
export function arrowSize(highlighted: boolean): number {
  return highlighted ? 26 : 20;
}

/**
 * At rest a light edge is faint. With something selected, its edges are drawn in full and the others nearly go.
 */
export function edgeOpacity(weight: number, emphasis: "selected" | "rest" | "other"): number {
  if (emphasis === "selected") return 1;
  const resting = 0.3 + 0.7 * weight;
  return emphasis === "rest" ? resting : resting * 0.2;
}
