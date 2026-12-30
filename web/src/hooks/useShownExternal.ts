import { useSyncExternalStore } from "react";
import { readStoredJson, writeStoredJson } from "./useStoredState";

// Whether libraries (what is declared outside a repository) are shown: one choice for every page and every repository,
// kept on the device. A module store, so that all who read it on a page follow a change at once.
const KEY = "shown.external";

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
