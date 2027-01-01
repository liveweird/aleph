import { useLayoutEffect, useRef, type FocusEvent } from "react";

const NAMES = "[data-place]";

/**
 * Many names as one stop for the Tab key. The names are written with `data-place` and out of the Tab order; the one
 * that had the focus last, or the first, is put back into it. Moving between them is the view's own. It writes to the
 * elements and keeps no state, so that a picture of thousands of cells is not drawn again as the focus moves.
 */
export function useOneTabStop() {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const names = [...(root.current?.querySelectorAll<HTMLElement>(NAMES) ?? [])];
    if (names.length > 0 && !names.some((name) => name.tabIndex === 0)) names[0].tabIndex = 0;
  });

  const onFocus = (event: FocusEvent) => {
    const focused = event.target.closest<HTMLElement>(NAMES);
    if (!focused) return;
    for (const name of root.current!.querySelectorAll<HTMLElement>(`${NAMES}[tabindex="0"]`)) name.tabIndex = -1;
    focused.tabIndex = 0;
  };

  return { root, onFocus };
}
