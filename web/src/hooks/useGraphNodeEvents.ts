import { createContext, useCallback, useMemo, useState, type KeyboardEvent, type MouseEvent } from "react";
import type { Edge } from "@xyflow/react";
import { isArrowKey, nextDependency, nodeTowards, readingOrder } from "../utils/graphKeyboard";
import type { DrawnDependency, GraphElement, GraphSelection } from "../utils/graphModel";
import type { MapMeasure } from "../utils/mapMeasures";
import type { GraphPositions, LaidOutNode } from "../utils/graphLayout";

/** What a node reads and reports. A context, so that a selection does not replace React Flow's node objects. */
export interface GraphNodeContextValue {
  selectedId: string | null;
  /** The one node Tab reaches; the arrow keys move from there. */
  tabbableId: string | null;
  /** The node the keyboard just moved to, until it has taken the focus. */
  focusId: string | null;
  onKeyDown: (id: string, event: KeyboardEvent) => void;
  onFocus: (id: string) => void;
  onFocused: () => void;
}

/** Provided by `GraphCanvas` around every node. */
export const GraphNodeContext = createContext<GraphNodeContextValue | null>(null);

/** What every box is marked with; null for no mark. A context for the same reason. */
export const GraphMarkContext = createContext<MapMeasure | null>(null);

export interface GraphInteraction {
  selection: GraphSelection | null;
  onSelectionChange: (selection: GraphSelection | null) => void;
  onOpenNode: (id: string) => void;
}

/**
 * What a person does TO the graph. A click or Enter selects an element, a double click or Shift+Enter opens it, and a
 * context element, which lies outside the scope, opens at once. The arrow keys, Home and End move between elements,
 * E and Shift+E step through the focused element's dependencies, Escape clears.
 */
export function useGraphNodeEvents({
  selection,
  onSelectionChange,
  onOpenNode,
  dependencies,
  positions,
  reveal,
}: GraphInteraction & {
  dependencies: readonly DrawnDependency[];
  positions: GraphPositions;
  /** Brings a node into view; `"keyboard"` also makes it large enough to read. */
  reveal: (id: string, reason: "keyboard" | "focus") => void;
}) {
  const [lastFocused, setLastFocused] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const order = useMemo(() => readingOrder(positions), [positions]);
  const selectedId = selection?.type === "node" && positions[selection.id] ? selection.id : null;
  const tabbableId = lastFocused && positions[lastFocused] ? lastFocused : (selectedId ?? order[0] ?? null);

  const moveTo = useCallback(
    (id: string) => {
      reveal(id, "keyboard");
      setLastFocused(id);
      setFocusId(id);
    },
    [reveal],
  );

  const onKeyDown = useCallback(
    (id: string, event: KeyboardEvent) => {
      const { key, shiftKey } = event;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (isArrowKey(key) || key === "Home" || key === "End") {
        event.preventDefault();
        const towards = isArrowKey(key) ? nodeTowards(positions, id, key) : order.at(key === "Home" ? 0 : -1);
        if (towards) moveTo(towards);
      } else if (key === "Enter" && shiftKey) {
        // Without this the button would also click, which selects.
        event.preventDefault();
        onOpenNode(id);
      } else if (key === "e" || key === "E") {
        event.preventDefault();
        const next = nextDependency(dependencies, id, selection, shiftKey ? -1 : 1);
        if (next) onSelectionChange({ type: "edge", sourceId: next.sourceId, targetId: next.targetId });
      } else if (key === "Escape") {
        onSelectionChange(null);
      }
    },
    [dependencies, moveTo, onOpenNode, onSelectionChange, order, positions, selection],
  );

  const onFocus = useCallback(
    (id: string) => {
      reveal(id, "focus");
      setLastFocused(id);
    },
    [reveal],
  );
  const onFocused = useCallback(() => setFocusId(null), []);

  const context = useMemo(
    () => ({ selectedId, tabbableId, focusId, onKeyDown, onFocus, onFocused }),
    [selectedId, tabbableId, focusId, onKeyDown, onFocus, onFocused],
  );

  const handlers = {
    onNodeClick: (_event: MouseEvent, node: LaidOutNode<GraphElement>) => {
      if (node.data.element.context) onOpenNode(node.id);
      else onSelectionChange({ type: "node", id: node.id });
    },
    onNodeDoubleClick: (_event: MouseEvent, node: LaidOutNode<GraphElement>) => {
      // A context element has opened on the first click already.
      if (!node.data.element.context) onOpenNode(node.id);
    },
    onEdgeClick: (_event: MouseEvent, edge: Edge) =>
      onSelectionChange({ type: "edge", sourceId: edge.source, targetId: edge.target }),
    onPaneClick: () => onSelectionChange(null),
  };

  return { context, handlers, tabbableId, focusedId: lastFocused, moveTo };
}
