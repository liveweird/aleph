/* eslint-disable react-refresh/only-export-components */
// -- test scaffolding: the mocked components and helpers share one file (the test/render.tsx idiom).
import { useEffect, useState, type ComponentType, type CSSProperties, type MouseEvent, type ReactNode } from "react";

/**
 * The `@xyflow/react` mock for the graph's tests. React Flow needs real DOM measurement that happy-dom cannot give, so
 * the canvas is a plain list: unlike the real one it measures, positions and culls nothing. It does render the app's own
 * node and edge components, so what they write and how they behave is tested for real; a browser checks the drawing.
 * Every prop the graph relies on is surfaced here.
 *
 * Usage: `vi.mock("@xyflow/react", () => import("../test/reactFlowStub"));`
 */

/** What the stub's instance answers with, and what it was asked to do. Reset it in `beforeEach`. */
export const stubFlow = {
  x: 0,
  y: 0,
  zoom: 1,
  /** The ids the canvas holds now, which `fitView` records. */
  held: [] as string[],
  fits: [] as string[][],
  centers: [] as { x: number; y: number; zoom: number }[],
  reset() {
    this.x = 0;
    this.y = 0;
    this.zoom = 1;
    this.held = [];
    this.fits = [];
    this.centers = [];
  },
};

export class NodeChangeset {
  applyTo<T>(nodes: T[]): T[] {
    return nodes;
  }
}

export function useNodesState<T>(initial: T[]) {
  const [nodes, setNodes] = useState(initial);
  return [nodes, setNodes, () => {}] as const;
}

type StubNode = { id: string; type: string; position: { x: number; y: number }; data: unknown };
type StubEdge = {
  id: string;
  type: string;
  source: string;
  target: string;
  data: unknown;
  markerEnd: { color: string };
  ariaLabel?: string;
};

interface Props {
  nodes: StubNode[];
  edges: StubEdge[];
  nodeTypes: Record<string, ComponentType<Record<string, unknown>>>;
  edgeTypes: Record<string, ComponentType<Record<string, unknown>>>;
  onInit: (instance: unknown) => void;
  onNodesChange: (changes: NodeChangeset) => void;
  onNodeClick: (event: MouseEvent, node: StubNode) => void;
  onNodeDoubleClick: (event: MouseEvent, node: StubNode) => void;
  onEdgeClick: (event: MouseEvent, edge: StubEdge) => void;
  onEdgeMouseEnter: (event: MouseEvent, edge: StubEdge) => void;
  onEdgeMouseLeave: (event: MouseEvent, edge: StubEdge) => void;
  onNodeMouseEnter: (event: MouseEvent, node: StubNode) => void;
  onNodeMouseLeave: (event: MouseEvent, node: StubNode) => void;
  onPaneClick: () => void;
  onlyRenderVisibleElements: boolean;
  minZoom: number;
  "data-drawn-nodes": number;
  ariaLabelConfig: Record<string, string>;
  forceColorMode: string;
  children: ReactNode;
}

export function ReactFlow(props: Props) {
  const { nodes, edges, nodeTypes, edgeTypes, onInit, onNodesChange } = props;

  // Once, like React Flow: the instance is created and the nodes are measured.
  const [instance] = useState(() => ({
    fitView() {
      stubFlow.fits.push(stubFlow.held);
    },
    getZoom: () => stubFlow.zoom,
    screenToFlowPosition: (point: { x: number; y: number }) => ({
      x: (point.x - stubFlow.x) / stubFlow.zoom,
      y: (point.y - stubFlow.y) / stubFlow.zoom,
    }),
    setCenter(x: number, y: number, { zoom }: { zoom: number }) {
      stubFlow.centers.push({ x, y, zoom });
    },
  }));
  useEffect(() => {
    stubFlow.held = nodes.map((n) => n.id).sort();
  });
  useEffect(() => {
    onInit(instance);
    onNodesChange(new NodeChangeset());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-once, mirroring React Flow's own onInit contract
  }, []);

  return (
    <div
      data-testid="flow"
      data-virtualized={String(props.onlyRenderVisibleElements)}
      data-min-zoom={props.minZoom}
      data-drawn-nodes={props["data-drawn-nodes"]}
      data-color-mode={props.forceColorMode}
      data-controls={Object.values(props.ariaLabelConfig).join("|")}
    >
      <button type="button" data-testid="pane" onClick={props.onPaneClick}>
        pane
      </button>
      {props.children}
      {edges.map((edge) => {
        const Edge = edgeTypes[edge.type];
        return (
          <div
            key={edge.id}
            data-testid={`edge:${edge.source}>${edge.target}`}
            data-marker={edge.markerEnd.color}
            data-announced={edge.ariaLabel}
            onClick={(event) => props.onEdgeClick(event, edge)}
            onMouseEnter={(event) => props.onEdgeMouseEnter(event, edge)}
            onMouseLeave={(event) => props.onEdgeMouseLeave(event, edge)}
          >
            <Edge id={edge.id} data={edge.data} markerEnd={edge.markerEnd.color} />
          </div>
        );
      })}
      {nodes.map((node) => {
        const Node = nodeTypes[node.type];
        return (
          <div
            key={node.id}
            data-testid={`node:${node.id}`}
            data-pos={`${node.position.x},${node.position.y}`}
            onClick={(event) => props.onNodeClick(event, node)}
            onDoubleClick={(event) => props.onNodeDoubleClick(event, node)}
            onMouseEnter={(event) => props.onNodeMouseEnter(event, node)}
            onMouseLeave={(event) => props.onNodeMouseLeave(event, node)}
          >
            <Node id={node.id} data={node.data} />
          </div>
        );
      })}
    </div>
  );
}

export function BaseEdge({ style }: { style: CSSProperties }) {
  return (
    <span
      data-testid="edge-path"
      data-stroke={style.stroke}
      data-width={style.strokeWidth}
      data-opacity={style.opacity}
      data-dash={style.strokeDasharray ?? "none"}
      data-cap={style.strokeLinecap}
    />
  );
}

export function EdgeLabelRenderer({ children }: { children: ReactNode }) {
  return children;
}

export function Background() {
  return null;
}

export function Controls() {
  return null;
}

export function Panel({ children }: { children: ReactNode }) {
  return <div>{children}</div>;
}

export function Handle() {
  return null;
}

export const Position = { Left: "left", Right: "right" };
export const MarkerType = { ArrowClosed: "arrowclosed" };

// The cluster frames render through the viewport portal; here it is a passthrough, so they are ordinary DOM.
export function ViewportPortal({ children }: { children: ReactNode }) {
  return <div>{children}</div>;
}

// The culled frames read the viewport store; the stub's canvas is never measured, which keeps every frame.
const STORE = { transform: [0, 0, 1] as [number, number, number], width: 0, height: 0 };
export function useViewportStore<T>(selector: (state: typeof STORE) => T): T {
  return selector(STORE);
}
