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
import { formatCount } from "../utils/format";
import { aroundBoxes, edgeCurve, PAIR_SHIFT } from "../utils/graphEdgeCurve";
import { placeLabels } from "../utils/graphLabelPlacement";
import { dependencyLabel, dependencyName } from "../utils/graphLabels";
import { framePrefixes, nodeNames } from "../utils/graphNames";
import {
  clusterFrames,
  GRAPH_MIN_ZOOM,
  GRAPH_NODE_HEIGHT,
  GRAPH_NODE_WIDTH,
  isVirtualized,
  LABEL_LIMIT,
  READABLE_ZOOM,
  type GraphPositions,
} from "../utils/graphLayout";
import { openingView } from "../utils/graphOpening";
import { dependencyKey, type DrawnDependency, type GraphElement } from "../utils/graphModel";
import { arrowSize, edgeStroke, edgeWeight } from "../utils/graphStyles";
import classes from "../theme.module.css";
import ClusterFrames from "./ClusterFrames";
import GraphEdge, { type GraphEdgeData } from "./GraphEdge";
import GraphLegend from "./GraphLegend";
import GraphNode, { type ElementNode } from "./GraphNode";

const NODE_TYPES = { element: GraphNode };
const EDGE_TYPES = { dependency: GraphEdge };
/** A small graph is not blown up past its natural size; the padding leaves room for the frames around the nodes. */
const FIT = { maxZoom: 1, padding: "40px" } as const;
/** A keyboard move to a node zooms in to here when the canvas is too far out to read it. */
const KEYBOARD_ZOOM = 0.75;
const UNREADABLE_ZOOM = 0.5;

type DependencyEdge = Edge<GraphEdgeData>;

function marker(highlighted: boolean) {
  const size = arrowSize(highlighted);
  // In the canvas's own measure: by default an arrow head grows with its line's width.
  const units = { width: size, height: size, markerUnits: "userSpaceOnUse" };
  return { type: MarkerType.ArrowClosed, color: edgeStroke(highlighted), ...units };
}

/**
 * The React Flow canvas over a finished layout: the elements and their parents' frames, the dependency edges, the
 * selection and the keyboard. Positions are fixed: nothing is dragged or connected.
 */
export default function GraphCanvas({
  elements,
  dependencies,
  positions,
  answer = false,
  selection,
  onSelectionChange,
  onOpenNode,
}: GraphInteraction & {
  elements: readonly GraphElement[];
  dependencies: readonly DrawnDependency[];
  positions: GraphPositions;
  /** The picture of a query's answer: every frame says where its boxes are, and it is read from the top left. */
  answer?: boolean;
}) {
  const { t, i18n } = useTranslation();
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
        zoom: reason === "keyboard" && zoom < UNREADABLE_ZOOM ? KEYBOARD_ZOOM : zoom,
      });
    },
    [instance, positions],
  );

  const [hoveredEdge, setHoveredEdge] = useState<string | null>(null);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const { context, handlers, tabbableId, focusedId, moveTo } = useGraphNodeEvents({
    selection,
    onSelectionChange,
    onOpenNode,
    dependencies,
    positions,
    reveal,
  });

  // Rebuilt only for a new layout: the selection reaches the nodes through the context. Replaced during the render, so
  // that React Flow never holds new edges beside old nodes.
  const laidOut = useMemo<ElementNode[]>(() => {
    const shownNames = nodeNames(elements, answer);
    return elements.map((element) => ({
      id: element.id,
      type: "element",
      position: positions[element.id],
      data: { element, shownName: shownNames.get(element.id)! },
    }));
  }, [elements, positions, answer]);
  const [nodes, setNodes] = useNodesState<ElementNode>(laidOut);
  const [shown, setShown] = useState(laidOut);
  if (shown !== laidOut) {
    setShown(laidOut);
    setNodes(laidOut);
  }

  // Frame a new set of elements once React Flow holds it; a selection or new counts leave the view alone. What would be
  // too small to read whole opens on its most connected element instead; the controls still fit everything.
  const elementSet = useMemo(() => nodes.map((n) => n.id).sort((a, b) => a.localeCompare(b)).join("|"), [nodes]);
  const latest = useRef({ positions, dependencies });
  useEffect(() => {
    latest.current = { positions, dependencies };
  }, [positions, dependencies]);
  useEffect(() => {
    if (!instance) return;
    const box = container.current!.getBoundingClientRect();
    const view = openingView(latest.current.positions, latest.current.dependencies, box, READABLE_ZOOM, answer);
    if (view) void instance.setCenter(view.x, view.y, { zoom: READABLE_ZOOM });
    else void instance.fitView(FIT);
  }, [instance, elementSet, answer]);

  const names = useMemo(() => new Map(elements.map((e) => [e.id, e.name])), [elements]);
  const baseEdges = useMemo<DependencyEdge[]>(() => {
    const drawn = new Set(dependencies.map((dependency) => dependency.key));
    const heaviest = dependencies.reduce((most, dependency) => Math.max(most, dependency.counted), 1);
    // A small graph is drawn in layers, where a line that skips one would run through the box in it.
    const small = dependencies.length <= LABEL_LIMIT;
    const between = (sourceId: string, targetId: string, shift: number) => {
      const curve = edgeCurve(positions[sourceId], positions[targetId], shift);
      if (!small) return curve;
      const others = Object.entries(positions).filter(([id]) => id !== sourceId && id !== targetId);
      return aroundBoxes(curve, others.map(([, box]) => box));
    };
    return dependencies.map((dependency) => {
      const { sourceId, targetId } = dependency;
      const ends = { source: names.get(sourceId)!, target: names.get(targetId)! };
      // Two elements that depend on each other: their edges run one above the other.
      const opposite = drawn.has(dependencyKey(targetId, sourceId));
      const shift = opposite ? PAIR_SHIFT * (sourceId < targetId ? -1 : 1) : 0;
      return {
        id: dependency.key,
        type: "dependency",
        source: sourceId,
        target: targetId,
        markerEnd: marker(false),
        // Else React Flow announces the line by the ids of its ends.
        ariaLabel: t("graph.edge.line", ends),
        data: {
          dependency,
          curve: between(sourceId, targetId, shift),
          label: dependencyLabel(dependency, t),
          name: dependencyName(dependency, ends.source, ends.target, t),
          showLabel: small,
          labelAt: 0.5,
          highlighted: false,
          faded: false,
          pinned: false,
          weight: edgeWeight(dependency.counted, heaviest),
        },
      };
    });
  }, [dependencies, positions, names, t]);

  const selectedNode = selection?.type === "node" ? selection.id : null;
  const selectedEdge = selection?.type === "edge" ? dependencyKey(selection.sourceId, selection.targetId) : null;
  const drawnEdges = useMemo(() => {
    const own = (edge: DependencyEdge) =>
      edge.id === selectedEdge || edge.source === selectedNode || edge.target === selectedNode;
    const highlighted = baseEdges.filter(own);
    if (highlighted.length === 0) return baseEdges;
    // Last, so that they are painted over the others.
    return [
      ...baseEdges.filter((edge) => !own(edge)).map((edge) => ({ ...edge, data: { ...edge.data!, faded: true } })),
      ...highlighted.map((edge) => ({
        ...edge,
        markerEnd: marker(true),
        data: { ...edge.data!, highlighted: true, showLabel: true },
      })),
    ];
  }, [baseEdges, selectedNode, selectedEdge]);

  // Only the labels that are shown take room, and none covers another: a label is shown while it fits, if need be as its
  // count alone. The chosen edge's comes first and whole, then the selection's by weight, then the others. What is
  // pointed at, or focused beside the selected element, shows its whole label whether it fits or not.
  const edges = useMemo(() => {
    const selecting = drawnEdges.some((edge) => edge.data!.highlighted);
    const rank = (edge: DependencyEdge) => (edge.id === selectedEdge ? 0 : edge.data!.highlighted ? 1 : 2);
    const wanted = drawnEdges.filter((edge) => edge.data!.showLabel).reverse();
    if (selecting) {
      wanted.sort((a, b) => rank(a) - rank(b) || b.data!.dependency.counted - a.data!.dependency.counted);
    }
    const peers = new Set([hoveredNode, focusedId]);
    const pinned = new Set(
      drawnEdges.filter(
        (edge) =>
          edge.id === hoveredEdge
          || (edge.source === selectedNode && peers.has(edge.target))
          || (edge.target === selectedNode && peers.has(edge.source)),
      ),
    );
    const label = (edge: DependencyEdge, key: string, optional: boolean) => ({
      key,
      curve: edge.data!.curve,
      text: edge.data!.label,
      short: optional ? formatCount(edge.data!.dependency.counted, i18n.resolvedLanguage) : undefined,
    });
    // Placed after the others, under a key of their own, so that pointing at an edge moves no other label.
    const extra = (id: string) => `${id} pinned`;
    const places = placeLabels(
      [
        ...wanted.map((edge) => label(edge, edge.id, edge.id !== selectedEdge)),
        ...[...pinned].map((edge) => label(edge, extra(edge.id), false)),
      ],
      positions,
    );
    return drawnEdges.map((edge) => {
      const onTop = pinned.has(edge);
      // Where it sits already, so that a label under the pointer does not move away from it.
      const place = places.get(edge.id) ?? (onTop ? places.get(extra(edge.id)) : undefined);
      const showLabel = place !== undefined;
      const text = place && !onTop ? place.text : edge.data!.label;
      const labelAt = place?.at ?? 0.5;
      const same = showLabel === edge.data!.showLabel && text === edge.data!.label && labelAt === 0.5 && !onTop;
      if (same) return edge;
      // The accessible name begins with what is written, so a label written short needs a name of its own.
      const { dependency } = edge.data!;
      const name =
        text === edge.data!.label
          ? edge.data!.name
          : dependencyName(dependency, names.get(edge.source)!, names.get(edge.target)!, t, text);
      return { ...edge, data: { ...edge.data!, showLabel, label: text, name, labelAt, pinned: onTop } };
    });
  }, [drawnEdges, positions, names, t, selectedEdge, selectedNode, hoveredEdge, hoveredNode, focusedId,
    i18n.resolvedLanguage]);

  const frames = useMemo(() => {
    const parents = new Map(elements.flatMap((e) => (e.parent ? [[e.parent.id, e.parent.name] as const] : [])));
    // A frame says what its packages' names leave out, so it is drawn even where it is the only one.
    const prefixes = framePrefixes(elements);
    return clusterFrames(nodes, (element) => element.parent?.id, {
      includeSingle: answer || prefixes.size > 0 || nodes.some((n) => !n.data.element.parent),
    }).map((frame) => {
      const parent = parents.get(frame.key)!;
      const prefix = prefixes.get(frame.key);
      return { ...frame, label: prefix ? `${parent} · ${prefix.text}` : parent };
    });
  }, [elements, nodes, answer]);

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
        {/* React Flow takes its parent's whole height, which a canvas sized by the page's flex layout does not state. */}
        <div className={classes.graphSurface}>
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
            onEdgeMouseEnter={(_event, edge) => setHoveredEdge(edge.id)}
            onEdgeMouseLeave={() => setHoveredEdge(null)}
            onNodeMouseEnter={(_event, node) => setHoveredNode(node.id)}
            onNodeMouseLeave={() => setHoveredNode(null)}
            onPaneClick={handlers.onPaneClick}
            forceColorMode={colorScheme}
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
              <GraphLegend answer={answer} />
            </Panel>
          </ReactFlow>
        </div>
      </GraphNodeContext.Provider>
    </Paper>
  );
}
