import { useCallback, useEffect, useRef } from "react";

/**
 * Keeps the keyboard user's place when the graph's scope changes: what had the focus is gone with the old picture, so
 * the current breadcrumb takes it once it names the new scope. [moveTo] is called with the scope about to be shown.
 */
export function useFocusAfterMove(scopeId: number | undefined, arrived = false) {
  const trailRef = useRef<HTMLDivElement>(null);
  // [arrived]: the move was made on the page before this one, which opened on its scope.
  const wanted = useRef<{ scopeId: number | undefined } | null>(arrived ? { scopeId } : null);
  // No list of dependencies: the breadcrumb of a new scope is there only once its element has loaded.
  useEffect(() => {
    if (!wanted.current || wanted.current.scopeId !== scopeId) return;
    const here = trailRef.current?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!here) return;
    wanted.current = null;
    here.focus();
  });
  const moveTo = useCallback((next: number | undefined) => {
    wanted.current = { scopeId: next };
  }, []);
  return { trailRef, moveTo };
}
