import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Paper, useComputedColorScheme, VisuallyHidden } from "@mantine/core";
import {
  Background,
  Controls,
  MarkerType,
  Panel,
  ReactFlow,
  useNodesState,
  type Edge,
  type NodeChangeset,
  type ReactFlowInstance,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useTranslation } from "react-i18next";
import { GraphNodeContext, useGraphNodeEvents, type GraphInteraction } from "../hooks/useGraphNodeEvents";
import { placeLabels } from "../utils/graphLabelPlacement";
import { dependencyLabel, dependencyName } from "../utils/graphLabels";
import {
  clusterFrames,
  GRAPH_MIN_ZOOM,
  GRAPH_NODE_HEIGHT,
  GRAPH_NODE_WIDTH,
  isVirtualized,
  type GraphPositions,
  type LaidOutNode,
} from "../utils/graphLayout";
import { dependencyKey, type DrawnDependency, type GraphElement } from "../utils/graphModel";
import { edgeStroke } from "../utils/graphStyles";
import classes from "../theme.module.css";
import ClusterFrames from "./ClusterFrames";
import GraphEdge, { type GraphEdgeData } from "./GraphEdge";
import GraphLegend from "./GraphLegend";
import GraphNode from "./GraphNode";

const NODE_TYPES = { element: GraphNode };
const EDGE_TYPES = { dependency: GraphEdge };
/** A small graph is not blown up past its natural size; the padding leaves room for the frames around the nodes. */
const FIT = { maxZoom: 1, padding: "40px" } as const;
/** Up to this many edges every one is labelled; above it only those of the selection, if they are no more than this. */
export const LABEL_LIMIT = 40;
/** A keyboard move to a node zooms in to here when the canvas is too far out to read it. */
const READABLE_ZOOM = 0.75;
const UNREADABLE_ZOOM = 0.5;

type ElementNode = LaidOutNode<GraphElement>;
type DependencyEdge = Edge<GraphEdgeData>;

function marker(highlighted: boolean) {
  return { type: MarkerType.ArrowClosed, color: edgeStroke(highlighted), width: 14, height: 14 };
}

/**
 * The React Flow canvas over a finished layout: the elements and their parents' frames, the dependency edges, the
 * selection and the keyboard. Positions are fixed: nothing is dragged or connected.
 */
export default function GraphCanvas({
  elements,
  dependencies,
  positions,
  selection,
  onSelectionChange,
  onOpenNode,
}: GraphInteraction & {
  elements: readonly GraphElement[];
  dependencies: readonly DrawnDependency[];
  positions: GraphPositions;
}) {
  const { t } = useTranslation();
  const colorScheme = useComputedColorScheme("light");
  const container = useRef<HTMLDivElement>(null);
  const [instance, setInstance] = useState<ReactFlowInstance<ElementNode, DependencyEdge> | null>(null);
  const virtualized = isVirtualized(elements.length);

  const reveal = useCallback(
    (id: string, reason: "keyboard" | "focus") => {
      if (!instance) return;
      const position = positions[id];
      const box = container.current!.getBoundingClientRect();
      const from = instance.screenToFlowPosition({ x: box.left, y: box.top });
      const to = instance.screenToFlowPosition({ x: box.right, y: box.bottom });
      const zoom = instance.getZoom();
      // Arrow keys ask for the whole node; a focus (a click included) moves the view only for a node wholly outside it.
      const whole = position.x >= from.x && position.y >= from.y
        && position.x + GRAPH_NODE_WIDTH <= to.x && position.y + GRAPH_NODE_HEIGHT <= to.y;
      const partly = position.x < to.x && position.y < to.y
        && position.x + GRAPH_NODE_WIDTH > from.x && position.y + GRAPH_NODE_HEIGHT > from.y;
      if (reason === "focus" ? partly : whole && zoom >= UNREADABLE_ZOOM) return;
      void instance.setCenter(position.x + GRAPH_NODE_WIDTH / 2, position.y + GRAPH_NODE_HEIGHT / 2, {
        zoom: reason === "keyboard" && zoom < UNREADABLE_ZOOM ? READABLE_ZOOM : zoom,
      });
    },
    [instance, positions],
  );

  const { context, handlers, tabbableId, moveTo } = useGraphNodeEvents({
    selection,
    onSelectionChange,
    onOpenNode,
    dependencies,
    positions,
    reveal,
  });

  // Rebuilt only for a new layout: the selection reaches the nodes through the context. Replaced during the render, so
  // that React Flow never holds new edges beside old nodes.
  const laidOut = useMemo<ElementNode[]>(
    () =>
      elements.map((element) => ({
        id: element.id,
        type: "element",
        position: positions[element.id],
        data: { element },
      })),
    [elements, positions],
  );
  const [nodes, setNodes] = useNodesState<ElementNode>(laidOut);
  const [shown, setShown] = useState(laidOut);
  if (shown !== laidOut) {
    setShown(laidOut);
    setNodes(laidOut);
  }

  // Fit a new set of elements once React Flow holds it; a selection or new counts leave the view alone.
  const elementSet = useMemo(() => nodes.map((n) => n.id).sort((a, b) => a.localeCompare(b)).join("|"), [nodes]);
  useEffect(() => {
    void instance?.fitView(FIT);
  }, [instance, elementSet]);

  const names = useMemo(() => new Map(elements.map((e) => [e.id, e.name])), [elements]);
  const baseEdges = useMemo<DependencyEdge[]>(
    () =>
      dependencies.map((dependency) => ({
        id: dependency.key,
        type: "dependency",
        source: dependency.sourceId,
        target: dependency.targetId,
        markerEnd: marker(false),
        data: {
          dependency,
          label: dependencyLabel(dependency, t),
          name: dependencyName(dependency, names.get(dependency.sourceId)!, names.get(dependency.targetId)!, t),
          showLabel: dependencies.length <= LABEL_LIMIT,
          labelAt: 0.5,
          highlighted: false,
        },
      })),
    [dependencies, names, t],
  );

  const selectedNode = selection?.type === "node" ? selection.id : null;
  const selectedEdge = selection?.type === "edge" ? dependencyKey(selection.sourceId, selection.targetId) : null;
  const drawnEdges = useMemo(() => {
    const own = (edge: DependencyEdge) =>
      edge.id === selectedEdge || edge.source === selectedNode || edge.target === selectedNode;
    const highlighted = baseEdges.filter(own);
    if (highlighted.length === 0) return baseEdges;
    const labelled = highlighted.length <= LABEL_LIMIT;
    // Last, so that they are painted over the others.
    return [
      ...baseEdges.filter((edge) => !own(edge)),
      ...highlighted.map((edge) => ({
        ...edge,
        markerEnd: marker(true),
        data: { ...edge.data!, highlighted: true, showLabel: labelled || edge.data!.showLabel },
      })),
    ];
  }, [baseEdges, selectedNode, selectedEdge]);

  // Only the labels that are shown take room, the selection's first.
  const edges = useMemo(() => {
    const shownLabels = drawnEdges.filter((edge) => edge.data!.showLabel).reverse();
    const places = placeLabels(
      shownLabels.map((edge) => ({
        key: edge.id,
        sourceId: edge.source,
        targetId: edge.target,
        text: edge.data!.label,
      })),
      positions,
    );
    return drawnEdges.map((edge) =>
      places.has(edge.id) ? { ...edge, data: { ...edge.data!, labelAt: places.get(edge.id)! } } : edge,
    );
  }, [drawnEdges, positions]);

  const frames = useMemo(() => {
    const parents = new Map(elements.flatMap((e) => (e.parent ? [[e.parent.id, e.parent.name] as const] : [])));
    return clusterFrames(nodes, (element) => element.parent?.id, {
      includeSingle: nodes.some((n) => !n.data.element.parent),
    }).map((frame) => ({ ...frame, label: parents.get(frame.key)! }));
  }, [elements, nodes]);

  const selected = selectedNode ? names.get(selectedNode) : baseEdges.find((e) => e.id === selectedEdge)?.data!.name;
  const hintId = useId();

  return (
    <Paper
      ref={container}
      withBorder
      radius="md"
      className={classes.graphCanvas}
      role="group"
      aria-label={t("graph.canvas", { nodes: elements.length, edges: dependencies.length })}
      aria-describedby={hintId}
      // On a virtualized canvas the tabbable node may not be mounted: the canvas itself then takes Tab and goes there.
      tabIndex={virtualized ? 0 : undefined}
      onFocus={(event) => {
        const fromOutside = !event.currentTarget.contains(event.relatedTarget);
        if (event.target === event.currentTarget && fromOutside && tabbableId) moveTo(tabbableId);
      }}
    >
      <VisuallyHidden id={hintId}>{t("graph.keyboard")}</VisuallyHidden>
      <VisuallyHidden role="status">
        {selected
          ? t(selectedNode ? "graph.selected.node" : "graph.selected.edge", { name: selected })
          : null}
      </VisuallyHidden>
      <GraphNodeContext.Provider value={context}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          edgeTypes={EDGE_TYPES}
          onInit={setInstance}
          onNodesChange={(changes: NodeChangeset<ElementNode>) => setNodes((current) => changes.applyTo(current))}
          onNodeClick={handlers.onNodeClick}
          onNodeDoubleClick={handlers.onNodeDoubleClick}
          onEdgeClick={handlers.onEdgeClick}
          onPaneClick={handlers.onPaneClick}
          forceColorMode={colorScheme}
          fitView
          fitViewOptions={FIT}
          minZoom={GRAPH_MIN_ZOOM}
          onlyRenderVisibleElements={virtualized}
          // The laid-out count: with virtualization the DOM holds only what is in view.
          data-drawn-nodes={elements.length}
          nodesDraggable={false}
          nodesConnectable={false}
          // Selection and keyboard are ours: React Flow's would add a second tab stop to every node.
          elementsSelectable={false}
          nodesFocusable={false}
          edgesFocusable={false}
          disableKeyboardA11y
          zoomOnDoubleClick={false}
          ariaLabelConfig={{
            "controls.ariaLabel": t("graph.controls.label"),
            "controls.zoomIn.ariaLabel": t("graph.controls.zoomIn"),
            "controls.zoomOut.ariaLabel": t("graph.controls.zoomOut"),
            "controls.fitView.ariaLabel": t("graph.controls.fitView"),
          }}
          proOptions={{ hideAttribution: false }}
        >
          <ClusterFrames frames={frames} cull={virtualized} />
          <Background />
          <Controls showInteractive={false} fitViewOptions={FIT} />
          <Panel position="top-right">
            <GraphLegend />
          </Panel>
        </ReactFlow>
      </GraphNodeContext.Provider>
    </Paper>
  );
}
