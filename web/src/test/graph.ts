// Small graphs for the tests, in the shape the components take.
import type { Certainty, DependencyCategory, GraphDependency, GraphElement } from "../utils/graphModel";

export function element(id: string, over: Partial<GraphElement> = {}): GraphElement {
  return { id, name: id, kind: "kotlin.class", category: "TYPE", external: false, test: false, ...over };
}

export function dependency(
  sourceId: string,
  targetId: string,
  ...counts: [DependencyCategory, Certainty, number][]
): GraphDependency {
  const rows = counts.length > 0 ? counts : [["CALL", "EXACT", 1] as const];
  return { sourceId, targetId, counts: rows.map(([category, certainty, count]) => ({ category, certainty, count })) };
}

/** [count] elements named `n0`, `n1`, ..., each depending on the next one. */
export function chain(count: number): { nodes: GraphElement[]; edges: GraphDependency[] } {
  const nodes = Array.from({ length: count }, (_, i) => element(`n${i}`));
  return { nodes, edges: nodes.slice(1).map((node, i) => dependency(`n${i}`, node.id)) };
}
