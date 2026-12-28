import { useMemo, useState } from "react";
import { IconTopologyStar3 } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useGraphLayoutWorker } from "../hooks/useGraphLayoutWorker";
import type { GraphInteraction } from "../hooks/useGraphNodeEvents";
import { graphGate } from "../utils/graphGate";
import { LARGE_GRAPH_NODES, layoutOptions } from "../utils/graphLayout";
import { drawnDependencies, layoutRequest, type GraphDependency, type GraphElement } from "../utils/graphModel";
import classes from "../theme.module.css";
import EmptyState from "./EmptyState";
import GraphCanvas from "./GraphCanvas";
import GraphLayoutGate from "./GraphLayoutGate";

export type DependencyGraphProps = GraphInteraction & {
  /** The elements to draw, context ones included. Keep the array stable: a new one is laid out again. */
  nodes: readonly GraphElement[];
  /** Their dependencies, with the same rule. */
  edges: readonly GraphDependency[];
  /** The picture of a query's answer, which is laid out and framed as one (`GraphCanvas`). */
  answer?: boolean;
};

/**
 * A dependency graph from plain data, filling the height of its parent: the large-graph gate, the layout in a web
 * worker with its time limit and retry, and the canvas. Selection is the caller's state.
 */
export default function DependencyGraph({ nodes, edges, answer = false, ...interaction }: DependencyGraphProps) {
  const { t } = useTranslation();
  const [showAll, setShowAll] = useState(false);
  const inScope = useMemo(() => nodes.filter((node) => !node.context).length, [nodes]);
  // "Show everything" was a choice about a large graph: it lapses once the graph is small again.
  if (showAll && inScope <= LARGE_GRAPH_NODES) setShowAll(false);
  const gate = graphGate({ drawnNodes: inScope, showAll });
  const dependencies = useMemo(() => drawnDependencies(nodes, edges), [nodes, edges]);
  const job = useMemo(
    () =>
      gate === "large"
        ? null
        : { nodes, dependencies, request: layoutRequest(nodes, dependencies, layoutOptions(nodes.length, showAll, answer)) },
    [nodes, dependencies, gate, showAll, answer],
  );
  const { result, status, retry } = useGraphLayoutWorker(job);

  if (nodes.length === 0) return <EmptyState icon={IconTopologyStar3} label={t("graph.empty")} />;
  if (gate === "large") {
    return (
      <GraphLayoutGate kind="large" nodes={inScope} edges={dependencies.length} onShowAll={() => setShowAll(true)} />
    );
  }
  const failed = status === "timeout" || status === "error";
  return (
    <div className={classes.graphRoot}>
      {status === "pending" && <GraphLayoutGate kind="computing" />}
      {failed && <GraphLayoutGate kind="failed" timedOut={status === "timeout"} onRetry={retry} />}
      {/* The previous picture stays while a newer one is computed, never under a failure. */}
      {!failed && result && (
        <GraphCanvas
          elements={result.source.nodes}
          dependencies={result.source.dependencies}
          positions={result.positions}
          answer={answer}
          {...interaction}
        />
      )}
    </div>
  );
}
