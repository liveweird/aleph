import { useEffect, useRef, useState } from "react";
import { useDebouncedValue } from "@mantine/hooks";
import type { GraphSelection } from "../utils/graphModel";

/**
 * How long a selection waits before its panel opens, so that the second click of a double click still reaches the
 * element rather than the panel's overlay.
 */
const PANEL_DELAY_MS = 300;

/**
 * The selection and whether its panel was closed; one `asked` for from a panel opens at once. It may name an element
 * that the graph does not draw.
 */
type Panel = { selection: GraphSelection | null; closed: boolean; asked?: boolean; view: string };

/** The selection of a picture and the panel it opens. [view] names the picture: another one starts with nothing. */
export function useGraphPanel(view: string) {
  const [panel, setPanel] = useState<Panel>({ selection: null, closed: true, view });
  if (panel.view !== view) setPanel({ selection: null, closed: true, view });
  const { selection } = panel;
  const [settled] = useDebouncedValue(selection, PANEL_DELAY_MS);
  const open = !panel.closed && (panel.asked || settled === selection) ? selection : null;

  // The panels are mounted only while open, so the focus is put back here: to where it was before the first of them.
  const opener = useRef<HTMLElement | null>(null);
  const isPanelOpen = open !== null;
  useEffect(() => {
    opener.current = isPanelOpen ? (opener.current ?? (document.activeElement as HTMLElement | null)) : null;
  }, [isPanelOpen]);

  return {
    selection,
    /** What the panel that is shown is about, or null. */
    open,
    select: (next: GraphSelection | null) => setPanel({ selection: next, closed: next === null, view }),
    close: () => {
      const from = opener.current;
      opener.current = null;
      setPanel({ selection, closed: true, view });
      setTimeout(() => from?.focus());
    },
    openElement: (elementId: number) =>
      setPanel({ selection: { type: "node", id: String(elementId) }, closed: false, asked: true, view }),
  };
}
