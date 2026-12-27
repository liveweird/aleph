import type { ElementSelection } from "../hooks/useElementSelection";
import ElementDrawer from "./ElementDrawer";

/** The drawer of a list page: open while an element is chosen, and following the links inside it. */
export default function ElementPanel({ revisionId, selection }: { revisionId: number; selection: ElementSelection }) {
  if (selection.elementId === null) return null;
  return (
    <ElementDrawer
      revisionId={revisionId}
      elementId={selection.elementId}
      onClose={selection.close}
      onOpenElement={selection.open}
    />
  );
}
