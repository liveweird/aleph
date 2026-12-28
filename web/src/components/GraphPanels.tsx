import type { GraphDependency, GraphElement, GraphSelection } from "../utils/graphModel";
import DependencyDrawer, { type PlacesAsked } from "./DependencyDrawer";
import ElementDrawer from "./ElementDrawer";

/** The panel of what is selected in a picture: an element, or one of its lines. */
export default function GraphPanels({
  revisionId,
  open,
  nodes,
  edges,
  kindLabels,
  places,
  onClose,
  onOpenElement,
}: {
  revisionId: number;
  open: GraphSelection | null;
  nodes: readonly GraphElement[];
  edges: readonly GraphDependency[];
  kindLabels: ReadonlyMap<string, string>;
  /** Under what the places of a line are asked; a picture without them lists none. */
  places?: PlacesAsked;
  onClose: () => void;
  onOpenElement: (elementId: number) => void;
}) {
  if (open?.type === "node") {
    return (
      <ElementDrawer revisionId={revisionId} elementId={Number(open.id)} onClose={onClose} onOpenElement={onOpenElement} />
    );
  }
  const edge =
    open && edges.find((one) => one.sourceId === open.sourceId && one.targetId === open.targetId);
  if (!edge) return null;
  const end = (id: string) => nodes.find((node) => node.id === id)!;
  return (
    <DependencyDrawer
      key={`${edge.sourceId} ${edge.targetId}`}
      revisionId={revisionId}
      source={end(edge.sourceId)}
      target={end(edge.targetId)}
      counts={edge.counts}
      places={places}
      kindLabels={kindLabels}
      onClose={onClose}
      onOpenElement={onOpenElement}
    />
  );
}
