import { useCallback } from "react";
import { showSuccessToast } from "../utils/toast";

/**
 * Writes text to the clipboard and says [done] when it is there. `null` where the browser has no Clipboard API, as on a
 * plain `http` address other than the machine's own: no control is then shown, rather than one that cannot work. A write
 * the browser refuses shows nothing. Ported from Toadie's `useCopyEntityLink`.
 */
export function useCopyText(done: string): ((text: string) => void) | null {
  const available = typeof navigator !== "undefined" && typeof navigator.clipboard?.writeText === "function";
  const copy = useCallback(
    (text: string) => {
      navigator.clipboard.writeText(text).then(
        () => showSuccessToast(done),
        () => undefined,
      );
    },
    [done],
  );
  return available ? copy : null;
}
