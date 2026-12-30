import { useTranslation } from "react-i18next";
import type { QueryCheck, QueryGraph } from "../api/queries";
import type { Revision } from "../api/revisions";
import { useQueryNotes } from "../hooks/useQueryNotes";
import { measuredBy } from "../utils/elementViews";
import { formatCount } from "../utils/format";
import GraphNotes, { DENSE_EDGES } from "./GraphNotes";

/** Why there is no line, by what the filters keep out. */
const NO_LINES = {
  nothing: "graph.completeness.noDependencies",
  candidates: "query.graph.noneSure",
  more: "graph.completeness.filteredOut",
} as const;

/** What brings back the parts of an answer that the two switches keep out, and how many they are. */
function useOffer(graph: QueryGraph, onShowLeftOut: (named: { test: boolean; external: boolean }) => void) {
  const { t, i18n } = useTranslation();
  const number = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const { test, external } = graph.leftOut;
  if (test === 0 && external === 0) return undefined;
  const both = { tests: number(test), libraries: number(external) };
  // What the counts name, and no more.
  const onTake = () => onShowLeftOut({ test: test > 0, external: external > 0 });
  if (test > 0 && external > 0) {
    return { words: t("query.graph.leftOutBoth", both), action: t("graph.completeness.showBoth"), onTake };
  }
  return test > 0
    ? { words: t("query.graph.leftOutTests", both), action: t("graph.completeness.showTests"), onTake }
    : { words: t("query.graph.leftOutLibraries", both), action: t("graph.completeness.showLibraries"), onTake };
}

/**
 * What the picture of an answer holds and what it leaves out, the heaviest first: what of the answer is not drawn and
 * what is not there to be found. How its lines are read is the legend's, and said here only where the picture misleads
 * without it: dashed lines under a sentence that none was found, and lines that show the same places twice.
 */
export default function QueryGraphNotes({
  graph,
  revision,
  check,
  checkFailed,
  hides,
  nested,
  onShowLeftOut,
}: {
  graph: QueryGraph;
  revision: Revision | undefined;
  check: QueryCheck | undefined;
  checkFailed: boolean;
  /** What the filters on the dependencies keep out. */
  hides: keyof typeof NO_LINES;
  /** Whether an element of the picture may be inside another of it. */
  nested: boolean;
  onShowLeftOut: (named: { test: boolean; external: boolean }) => void;
}) {
  const { t, i18n } = useTranslation();
  const number = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const offer = useOffer(graph, onShowLeftOut);
  const { missing, none } = useQueryNotes(check, revision, measuredBy(revision, false), graph.totalNodes, graph.nodes);
  const unbound = revision !== undefined && revision.dependencies === undefined;
  const unread = revision?.files.withoutReferences ?? 0;
  const { nodes, edges } = graph;

  const between = () => {
    if (!graph.edgesCounted) return [t("query.graph.notCounted")];
    if (unbound) return [t("graph.completeness.notBound")];
    if (nodes.length > 1 && edges.length === 0) {
      return [t(hides === "nothing" && unread > 0 ? "graph.completeness.noneFound" : NO_LINES[hides])];
    }
    return [];
  };
  // A line is drawn dashed where all it stands for are candidates.
  const dashed = edges.some((edge) => edge.counts.every((count) => count.certainty === "CANDIDATE"));
  const lines = [
    ...missing,
    ...between(),
    ...(graph.truncated ? [t("query.graph.truncated", { shown: number(nodes.length) })] : []),
    ...(graph.edgesTruncated ? [t("query.graph.edgesTruncated", { shown: number(edges.length) })] : []),
    ...(none ? [none] : []),
    ...(none && dashed ? [t("query.graph.candidates")] : []),
    ...(nested && edges.length > 0 ? [t("query.graph.nested")] : []),
    ...(!graph.truncated && edges.length > DENSE_EDGES ? [t("query.graph.dense")] : []),
    // Said once: the sentence about what was not found holds it too.
    ...(!none && unread > 0 ? [t("indexing.overview.dependenciesMissing", { value: number(unread) })] : []),
    ...(checkFailed ? [t("query.checkFailed")] : []),
    // Said once: the sentence about what was not found holds the same two numbers.
    ...(!none && !unbound && graph.references > 0 && nodes.length > 0
      ? [t("query.graph.unresolved", { unresolved: number(graph.unresolved), references: number(graph.references) })]
      : []),
  ];
  return <GraphNotes flow offer={offer} lines={lines} />;
}
