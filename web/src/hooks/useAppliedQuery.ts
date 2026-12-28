import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { queryFragment, readQueryFragment } from "../utils/queryFragment";
import { isString, useStoredState } from "./useStoredState";

/** The query the page is asked with, as its address holds it. Applying and clearing are steps Back returns from. */
export function useAppliedQuery() {
  const location = useLocation();
  const navigate = useNavigate();
  const applied = readQueryFragment(location.hash);
  const go = (hash: string) => void navigate({ pathname: location.pathname, search: location.search, hash });
  const clear = () => {
    if (applied !== undefined) go("");
  };
  return {
    applied,
    /** A blank text clears; the query that is applied already is no new step. */
    apply: (text: string) => {
      if (text.trim() === "") clear();
      else if (text !== applied) go(queryFragment(text));
    },
    clear,
  };
}

export type AppliedQuery = ReturnType<typeof useAppliedQuery>;

/**
 * The text being written, kept on the device for each repository. A query that comes with the address is put into it:
 * on opening, and each time the address comes to hold another one.
 */
export function useQueryDraft(repositoryId: number, applied: string | undefined) {
  const [draft, setDraft] = useStoredState(`query.draft.${repositoryId}`, "", isString);
  const [seen, setSeen] = useState<string>();
  // Adjusted while rendering, so that no frame shows the earlier draft beside the new answer.
  if (seen !== applied) {
    setSeen(applied);
    if (applied !== undefined) setDraft(applied);
  }
  return [draft, setDraft] as const;
}
