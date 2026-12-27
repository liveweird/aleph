import { LARGE_GRAPH_NODES } from "./graphLayout";

/** `layout` = lay the graph out and draw it; `large` = stop and ask first (the gate panel). */
export type GraphGate = "layout" | "large";

/**
 * The large-graph gate: a graph of more than [LARGE_GRAPH_NODES] elements does not lay itself out unasked, because past
 * that size the layout takes long and the picture is hard to read. "Show everything" ([showAll]) is the bypass.
 * [drawnNodes] counts the elements of the scope, not the context elements around it, so that a full page of results
 * from the server is never held back by its own context.
 */
export function graphGate({ drawnNodes, showAll }: { drawnNodes: number; showAll: boolean }): GraphGate {
  return !showAll && drawnNodes > LARGE_GRAPH_NODES ? "large" : "layout";
}
