// The words for the graph's neutral vocabulary and for one edge's counts.
import type { ParseKeys, TFunction } from "i18next";
import type { Certainty, DependencyCategory, DrawnDependency, ElementCategory } from "./graphModel";

export const CATEGORY_LABELS: Record<ElementCategory, ParseKeys> = {
  MODULE: "graph.category.MODULE",
  NAMESPACE: "graph.category.NAMESPACE",
  FILE: "graph.category.FILE",
  TYPE: "graph.category.TYPE",
  EXTENSION: "graph.category.EXTENSION",
  CALLABLE: "graph.category.CALLABLE",
  VALUE: "graph.category.VALUE",
};

export const DEPENDENCY_LABELS = {
  IMPORT: "graph.dependency.IMPORT",
  INHERITANCE: "graph.dependency.INHERITANCE",
  REALIZATION: "graph.dependency.REALIZATION",
  EXTENSION: "graph.dependency.EXTENSION",
  TYPE_USE: "graph.dependency.TYPE_USE",
  CALL: "graph.dependency.CALL",
  ACCESS: "graph.dependency.ACCESS",
  ANNOTATION: "graph.dependency.ANNOTATION",
  WIRING: "graph.dependency.WIRING",
} as const satisfies Record<DependencyCategory, ParseKeys>;

export const CERTAINTY_LABELS = {
  EXACT: "graph.certainty.EXACT",
  CONTAINER: "graph.certainty.CONTAINER",
  CANDIDATE: "graph.certainty.CANDIDATE",
} as const satisfies Record<Certainty, ParseKeys>;

/** How many categories an edge's label spells out before it counts the rest. */
const LABEL_CATEGORIES = 2;

/**
 * What is written on an edge: the counts of its surest certainty, the largest categories first, then how many there are
 * of each weaker certainty, so that candidates never read as sure ones.
 */
export function dependencyLabel(dependency: DrawnDependency, t: TFunction): string {
  const sure = dependency.counts.filter((c) => c.certainty === dependency.certainty);
  const parts: string[] = sure
    .slice(0, LABEL_CATEGORIES)
    .map((c) => t("graph.edge.count", { category: t(DEPENDENCY_LABELS[c.category]), count: c.count }));
  if (sure.length > LABEL_CATEGORIES) parts.push(t("graph.edge.more", { count: sure.length - LABEL_CATEGORIES }));
  const weaker = new Map<Certainty, number>();
  for (const c of dependency.counts) {
    if (c.certainty !== dependency.certainty) weaker.set(c.certainty, (weaker.get(c.certainty) ?? 0) + c.count);
  }
  for (const [certainty, count] of weaker) {
    parts.push(t("graph.edge.also", { count, certainty: t(CERTAINTY_LABELS[certainty]) }));
  }
  return parts.join(", ");
}

/**
 * An edge's accessible name: what is written on it first, so that a voice command naming what is seen finds it (WCAG
 * 2.5.3), then the two ends and every count. [shown] is what is written where the whole label did not fit.
 */
export function dependencyName(
  dependency: DrawnDependency,
  source: string,
  target: string,
  t: TFunction,
  shown = dependencyLabel(dependency, t),
): string {
  const parts = dependency.counts
    .map((c) =>
      t("graph.edge.part", {
        category: t(DEPENDENCY_LABELS[c.category]),
        count: c.count,
        certainty: t(CERTAINTY_LABELS[c.certainty]),
      }),
    )
    .join(", ");
  return t("graph.edge.name", { label: shown, source, target, parts });
}
