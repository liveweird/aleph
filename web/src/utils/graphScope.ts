// Where the graph page stands: the levels, which of them a scope allows, and the API's answer as the canvas takes it.
import type { ParseKeys } from "i18next";
import type { Graph, GraphApiNode, Level } from "../api/graph";
import type { ElementCategory, GraphDependency, GraphElement } from "./graphModel";
import { revealHidden } from "./hiddenText";

/** Coarsest first. */
const LEVELS: readonly Level[] = ["MODULE", "NAMESPACE", "FILE", "DECLARATION", "MEMBER"];

/** The page opens on packages. */
const DEFAULT_LEVEL: Level = "NAMESPACE";

export const LEVEL_LABELS: Record<Level, ParseKeys> = {
  MODULE: "graph.level.MODULE",
  NAMESPACE: "graph.level.NAMESPACE",
  FILE: "graph.level.FILE",
  DECLARATION: "graph.level.DECLARATION",
  MEMBER: "graph.level.MEMBER",
};

/** The level an element of each category is at, when nothing else is around it. */
const CATEGORY_LEVEL: Record<ElementCategory, Level> = {
  MODULE: "MODULE",
  NAMESPACE: "NAMESPACE",
  FILE: "FILE",
  TYPE: "DECLARATION",
  EXTENSION: "DECLARATION",
  CALLABLE: "DECLARATION",
  VALUE: "DECLARATION",
};

/** The levels finer than a scope of [category]; without a scope, those the server answers without one. */
export function levelsInside(category: ElementCategory | undefined): Level[] {
  if (category === undefined) return ["MODULE", "NAMESPACE", "FILE"];
  return LEVELS.slice(LEVELS.indexOf(CATEGORY_LEVEL[category]) + 1);
}

export function parseLevel(value: string | null): Level | undefined {
  return LEVELS.find((level) => level === value);
}

/** The level to show without a scope: the asked one where that needs none, else packages. */
export function topLevel(level: Level | undefined): Level {
  return level !== undefined && levelsInside(undefined).includes(level) ? level : DEFAULT_LEVEL;
}

/** The level to open an element at; `null` for one that holds nothing to draw. */
export function drillLevel(category: ElementCategory): Level | null {
  if (category === "CALLABLE" || category === "VALUE") return null;
  return levelsInside(category)[0];
}

/**
 * The answer as plain graph data. Names come from the code, so what cannot be seen in them is written out.
 * [anonymous] stands for the name of a declaration that has none.
 */
export function graphData(
  graph: Pick<Graph, "nodes" | "edges"> & { contextNodes?: Graph["contextNodes"] },
  kindLabels: ReadonlyMap<string, string>,
  anonymous: string,
): { nodes: GraphElement[]; edges: GraphDependency[] } {
  const element = (node: GraphApiNode, context: boolean): GraphElement => {
    const label = kindLabels.get(node.kind);
    return {
      id: String(node.id),
      name: revealHidden(node.name) || anonymous,
      kind: node.kind,
      kindLabel: label === undefined ? undefined : revealHidden(label),
      qualifiedName: revealHidden(node.qualifiedName),
      path: node.category === "FILE" && !node.external ? node.qualifiedName : undefined,
      category: node.category,
      external: node.external,
      test: node.test,
      parent: node.parent ? { id: String(node.parent.id), name: revealHidden(node.parent.name) } : null,
      context,
      measures: node.measures,
    };
  };
  return {
    nodes: [...graph.nodes.map((n) => element(n, false)), ...(graph.contextNodes ?? []).map((n) => element(n, true))],
    edges: graph.edges.map((e) => ({ sourceId: String(e.sourceId), targetId: String(e.targetId), counts: e.counts })),
  };
}
