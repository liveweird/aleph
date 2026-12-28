import { useCallback, useId, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryAnswerKey } from "../api/queries";
import { useQueryDraft, type AppliedQuery } from "./useAppliedQuery";

/**
 * The state of the section that asks with a query: whether it is open, the text being written, and running and clearing
 * it. It belongs to the page, so that it stays when what is under the section changes.
 */
export function useQuerySection(repositoryId: number, revisionId: number, query: AppliedQuery) {
  const panelId = useId();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useQueryDraft(repositoryId, query.applied);
  // It opens with a query that comes with the address, and clearing the query does not close it.
  const [open, setOpen] = useState(query.applied !== undefined);
  const [seen, setSeen] = useState(query.applied);
  if (seen !== query.applied) {
    setSeen(query.applied);
    if (query.applied !== undefined) setOpen(true);
  }
  // Run and Clear send the focus to the editor. Either may replace what is around it, so the request names the query the
  // address is to hold by then, and the editor that is there with it takes it.
  const [focusRequest, setFocusRequest] = useState<{ applied: string | undefined }>();
  const focused = useCallback(() => setFocusRequest(undefined), []);

  return {
    panelId,
    open,
    toggle: () => {
      setFocusRequest(undefined);
      setOpen(!open);
    },
    applied: query.applied,
    draft,
    setDraft,
    focusRequest: focusRequest && focusRequest.applied === query.applied ? focusRequest : undefined,
    focused,
    run: () => {
      // A refusal or a failure stays in the cache and is never retried by itself: running again is the way to ask anew.
      void queryClient.resetQueries({
        queryKey: queryAnswerKey(revisionId, draft),
        predicate: (cached) => cached.state.status === "error",
      });
      // A blank text clears.
      setFocusRequest({ applied: draft.trim() === "" ? undefined : draft });
      query.apply(draft);
    },
    clear: () => {
      setFocusRequest({ applied: undefined });
      setDraft("");
      query.clear();
    },
  };
}

export type QuerySectionState = ReturnType<typeof useQuerySection>;
