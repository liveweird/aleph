// Aleph's graph as plain data: what the canvas draws, whatever the language. Nothing here or in the canvas reads an
// element's exact kind for meaning: the neutral category alone drives colour and shape, so a new language needs no change.
import type { LayoutOptions, LayoutRequest } from "./graphLayout";
import type { Measured } from "./mapMeasures";

export const ELEMENT_CATEGORIES = ["MODULE", "NAMESPACE", "FILE", "TYPE", "EXTENSION", "CALLABLE", "VALUE"] as const;
export type ElementCategory = (typeof ELEMENT_CATEGORIES)[number];

export const DEPENDENCY_CATEGORIES = [
  "IMPORT",
  "INHERITANCE",
  "REALIZATION",
  "EXTENSION",
  "TYPE_USE",
  "CALL",
  "ACCESS",
  "ANNOTATION",
  "WIRING",
] as const;
export type DependencyCategory = (typeof DEPENDENCY_CATEGORIES)[number];

/** Surest first: an edge draws as its surest certainty. */
export const CERTAINTIES = ["EXACT", "CONTAINER", "CANDIDATE"] as const;
export type Certainty = (typeof CERTAINTIES)[number];

export interface GraphElement extends Measured {
  id: string;
  name: string;
  /** The exact kind id, `<plugin>.<word>`. Shown, never interpreted. */
  kind: string;
  /** The kind in its language's words (`listKinds`); without it the id's own words are shown. */
  kindLabel?: string;
  qualifiedName?: string;
  /** Of a file of the repository, its path as stored, which a link is written from. The names above are for reading. */
  path?: string;
  category: ElementCategory;
  external: boolean;
  test: boolean;
  /** The container the element is framed by. */
  parent?: { id: string; name: string } | null;
  /** Outside the asked scope: drawn dashed, and a click opens it instead of selecting it. */
  context?: boolean;
}

interface DependencyCount {
  category: DependencyCategory;
  certainty: Certainty;
  count: number;
}

export interface GraphDependency {
  sourceId: string;
  targetId: string;
  counts: readonly DependencyCount[];
}

export type GraphSelection = { type: "node"; id: string } | { type: "edge"; sourceId: string; targetId: string };

/** One edge as drawn: one per ordered pair of drawn elements. */
export interface DrawnDependency {
  key: string;
  sourceId: string;
  targetId: string;
  /** The surest certainty among [counts]. */
  certainty: Certainty;
  /** Surest first, then the largest. */
  counts: DependencyCount[];
  /** What the edge is weighed by: exact and container counts, or candidates where there is nothing else. */
  counted: number;
}

export function dependencyKey(sourceId: string, targetId: string): string {
  return JSON.stringify([sourceId, targetId]);
}

/** The words of an exact kind without its plugin's prefix: `<plugin>.enum_class` reads "enum class". */
export function kindWords(kind: string): string {
  return kind.slice(kind.indexOf(".") + 1).replaceAll("_", " ");
}

const rank = (count: DependencyCount) => CERTAINTIES.indexOf(count.certainty);

/**
 * The edges to draw: rows of one ordered pair are one edge, and a row whose end is not drawn, a self-loop and an empty
 * count are left out. The order is that of each pair's first row.
 */
export function drawnDependencies(
  elements: readonly GraphElement[],
  dependencies: readonly GraphDependency[],
): DrawnDependency[] {
  const drawn = new Set(elements.map((element) => element.id));
  const pairs = new Map<string, { sourceId: string; targetId: string; counts: DependencyCount[] }>();
  for (const { sourceId, targetId, counts } of dependencies) {
    if (sourceId === targetId || !drawn.has(sourceId) || !drawn.has(targetId)) continue;
    const key = dependencyKey(sourceId, targetId);
    const pair = pairs.get(key) ?? { sourceId, targetId, counts: [] };
    pair.counts.push(...counts.filter((c) => c.count > 0));
    pairs.set(key, pair);
  }
  return [...pairs.entries()]
    .filter(([, pair]) => pair.counts.length > 0)
    .map(([key, pair]) => {
      const counts = [...pair.counts].sort((a, b) => rank(a) - rank(b) || b.count - a.count);
      const sure = counts.filter((c) => c.certainty !== "CANDIDATE");
      const counted = (sure.length > 0 ? sure : counts).reduce((sum, c) => sum + c.count, 0);
      return { ...pair, key, counts, certainty: counts[0].certainty, counted };
    });
}

/** The layout's input: ids, edges and the parent each element clusters under. */
export function layoutRequest(
  elements: readonly GraphElement[],
  dependencies: readonly DrawnDependency[],
  options: LayoutOptions,
): LayoutRequest {
  return {
    nodes: elements.map((e) => (e.parent ? { id: e.id, cluster: e.parent.id } : { id: e.id })),
    // Heaviest first: a layout that has to leave edges out leaves out the last ones.
    edges: [...dependencies]
      .sort((a, b) => b.counted - a.counted)
      .map((d) => ({ sourceId: d.sourceId, targetId: d.targetId })),
    options,
  };
}
