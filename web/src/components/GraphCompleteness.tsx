import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import type { Graph } from "../api/graph";
import type { Revision } from "../api/revisions";
import { formatCount } from "../utils/format";
import GraphNotes, { DENSE_EDGES } from "./GraphNotes";

/** What a filter took out of the picture whole, in words, and the words of the switch that brings it back. */
function leftOutWords(libraries: boolean, tests: boolean): [ParseKeys, ParseKeys] | undefined {
  if (libraries && tests) return ["graph.completeness.leftOutBoth", "graph.completeness.showBoth"];
  if (libraries) return ["graph.completeness.leftOutLibraries", "graph.completeness.showLibraries"];
  if (tests) return ["graph.completeness.leftOutTests", "graph.completeness.showTests"];
  return undefined;
}

/**
 * What the picture holds and what it leaves out, always said and never alarming: libraries and test code, cut elements,
 * neighbours and lines, the references that no line stands for, and the dependencies nobody looked for.
 */
export default function GraphCompleteness({
  graph,
  revision,
  note,
  librariesOff,
  testsOff,
  onShowLeftOut,
  drawn,
}: {
  graph: Graph;
  /** What the graph's revision says of itself; nothing is added to the lines until it is known. */
  revision?: Revision;
  note?: string;
  librariesOff: boolean;
  testsOff: boolean;
  /** Switches both on. */
  onShowLeftOut: () => void;
  /** Whether there is a picture: without one there is nothing to say about what it cuts. */
  drawn: boolean;
}) {
  const { t, i18n } = useTranslation();
  const number = (value: number) => formatCount(value, i18n.resolvedLanguage);
  // Without binding names there is nothing to find unresolved, and no dependency to miss.
  const unbound = revision !== undefined && revision.dependencies === undefined;
  const unread = revision?.files.withoutReferences ?? 0;
  const leftOut = leftOutWords(librariesOff, testsOff);
  const cut = [
    ...(note && !unbound ? [note] : []),
    ...(graph.truncated
      ? [t("graph.completeness.truncated", { shown: number(graph.nodes.length), total: number(graph.totalNodes) })]
      : []),
    ...(graph.contextTruncated ? [t("graph.completeness.contextTruncated")] : []),
    ...(graph.edgesTruncated ? [t("graph.completeness.edgesTruncated", { shown: number(graph.edges.length) })] : []),
    ...(!graph.truncated && graph.edges.length > DENSE_EDGES ? [t("graph.completeness.dense")] : []),
  ];
  const references = () =>
    graph.references === 0
      ? t("graph.completeness.noReferences")
      : t("graph.completeness.unresolved", {
          unresolved: number(graph.unresolved),
          references: number(graph.references),
        });
  const missing = unread > 0 ? [t("indexing.overview.dependenciesMissing", { value: number(unread) })] : [];
  // No reference among files that were not read for any is not none.
  const said = graph.references === 0 && unread > 0 ? missing : [references(), ...missing];
  const lines = [...(drawn ? cut : []), ...(unbound ? [t("graph.completeness.notBound")] : said)];
  const offer = leftOut && { words: t(leftOut[0]), action: t(leftOut[1]), onTake: onShowLeftOut };
  return <GraphNotes offer={offer} lines={lines} />;
}
