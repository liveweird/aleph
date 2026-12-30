import { useRef, useState } from "react";

/**
 * The element whose panel is open. Another revision numbers its elements anew, so a choice made in an earlier one is
 * dropped, and `stale` says that it was.
 */
export function useElementSelection(revisionId: number) {
  const [selected, setSelected] = useState<{ revisionId: number; elementId: number } | null>(null);
  // The panel is unmounted when it closes, so nothing else gives the focus back to where it was opened from.
  const opener = useRef<HTMLElement | null>(null);
  const current = selected?.revisionId === revisionId;
  return {
    elementId: current ? selected.elementId : null,
    stale: selected !== null && !current,
    open: (elementId: number) => {
      // A link inside the panel leads to another element; the way back stays where the panel was opened.
      if (!current) opener.current = document.activeElement as HTMLElement | null;
      setSelected({ revisionId, elementId });
    },
    close: () => {
      const from = opener.current;
      setSelected(null);
      // Once the panel and its focus trap are gone. What opened it may have left its list meanwhile, as where switching
      // libraries in the panel starts the list anew: then the page takes the focus, as after "Skip to content".
      setTimeout(() => (from?.isConnected ? from : document.getElementById("main-content"))?.focus());
    },
  };
}

export type ElementSelection = ReturnType<typeof useElementSelection>;
