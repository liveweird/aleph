import { useEffect, useSyncExternalStore } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { readStoredJson, writeStoredJson } from "./useStoredState";

// Whether libraries (what is declared outside a repository) are shown: one choice for every page and every repository,
// kept on the device. A module store, so that all who read it on a page follow a change at once. The address of some
// pages says `external=on` while they are shown, so that a shared link shows them too.
const KEY = "shown.external";

/** The parameter and the one word that says anything; any other says nothing. */
const PARAMETER = "external";
const ON = "on";

const listeners = new Set<() => void>();

/** What was chosen last where the device would not keep it, so that the switch is not a dead one. */
let unkept: boolean | undefined;

function read(): boolean {
  return unkept ?? readStoredJson(KEY) === true;
}

export function setShownExternal(shown: boolean): void {
  writeStoredJson(KEY, shown);
  unkept = readStoredJson(KEY) === shown ? undefined : shown;
  listeners.forEach((notify) => notify());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Libraries start left out: the pages are there to understand the code of the repository first. */
export function useShownExternal(): [boolean, (shown: boolean) => void] {
  return [useSyncExternalStore(subscribe, read), setShownExternal];
}

/** A link that says libraries are shown: read once, as the document loads. */
export function rememberShownFrom(search: string): void {
  if (new URLSearchParams(search).get(PARAMETER) === ON) setShownExternal(true);
}

/**
 * Keeps `external=on` in the address exactly while libraries are shown, without a step in the history. It looks after
 * every move, so a page that rewrites its address gets it back. Not `setSearchParams`, which would drop the fragment.
 *
 * Call it before the page's own effects that rewrite the address: of two moves made in one pass the later one holds.
 */
export function useShownInAddress(): void {
  const [shown] = useShownExternal();
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const parameters = new URLSearchParams(location.search);
    if ((parameters.get(PARAMETER) === ON) === shown) return;
    if (shown) parameters.set(PARAMETER, ON);
    else parameters.delete(PARAMETER);
    const search = parameters.toString();
    void navigate(
      { search: search && `?${search}`, hash: location.hash },
      { replace: true, state: location.state as unknown },
    );
  }, [location, shown, navigate]);
}
