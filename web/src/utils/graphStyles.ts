// How an edge is drawn. The canvas and its legend both read these, so the legend cannot drift.
import type { Certainty } from "./graphModel";

const DASHES: Record<Certainty, string | undefined> = { EXACT: undefined, CONTAINER: "1 5", CANDIDATE: "9 6" };

export function certaintyDash(certainty: Certainty): string | undefined {
  return DASHES[certainty];
}

export function edgeStroke(highlighted: boolean): string {
  return highlighted ? "var(--aleph-accent-ink)" : "var(--aleph-graph-line)";
}

/** Grows with the logarithm of the count, so that one hub does not bury the rest. */
export function edgeWidth(total: number, highlighted: boolean): number {
  return 1.25 + Math.min(1.75, Math.log10(Math.max(1, total))) + (highlighted ? 1 : 0);
}
