// Moving through the canvas with the keyboard: where an arrow key goes, and which dependency comes next.
import { dependencyKey, type DrawnDependency, type GraphSelection } from "./graphModel";
import type { GraphPositions } from "./graphLayout";

export type ArrowKey = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown";

const DIRECTIONS: Record<ArrowKey, { axis: "x" | "y"; sign: 1 | -1 }> = {
  ArrowLeft: { axis: "x", sign: -1 },
  ArrowRight: { axis: "x", sign: 1 },
  ArrowUp: { axis: "y", sign: -1 },
  ArrowDown: { axis: "y", sign: 1 },
};

export function isArrowKey(key: string): key is ArrowKey {
  return key in DIRECTIONS;
}

/** The layout runs left to right, so reading it goes down each column in turn. */
export function readingOrder(positions: GraphPositions): string[] {
  return Object.keys(positions).sort((a, b) => positions[a].x - positions[b].x || positions[a].y - positions[b].y);
}

/** The nearest node on [arrow]'s side of [fromId], straying sideways counting double; `null` at the edge. */
export function nodeTowards(positions: GraphPositions, fromId: string, arrow: ArrowKey): string | null {
  const from = positions[fromId];
  if (!from) return null;
  const { axis, sign } = DIRECTIONS[arrow];
  const across = axis === "x" ? "y" : "x";
  let best: { id: string; distance: number } | null = null;
  for (const [id, position] of Object.entries(positions)) {
    const ahead = (position[axis] - from[axis]) * sign;
    if (ahead <= 0) continue;
    const distance = ahead + 2 * Math.abs(position[across] - from[across]);
    if (!best || distance < best.distance) best = { id, distance };
  }
  return best?.id ?? null;
}

/** The dependency of [nodeId] after (`step` 1) or before (-1) the selected one, outgoing ones first. */
export function nextDependency(
  dependencies: readonly DrawnDependency[],
  nodeId: string,
  selection: GraphSelection | null,
  step: 1 | -1,
): DrawnDependency | null {
  const own = [
    ...dependencies.filter((d) => d.sourceId === nodeId),
    ...dependencies.filter((d) => d.targetId === nodeId),
  ];
  if (own.length === 0) return null;
  const selected = selection?.type === "edge" ? dependencyKey(selection.sourceId, selection.targetId) : null;
  const at = own.findIndex((d) => d.key === selected);
  const next = at < 0 ? (step === 1 ? 0 : own.length - 1) : (at + step + own.length) % own.length;
  return own[next];
}
