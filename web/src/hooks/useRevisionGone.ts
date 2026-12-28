import { useEffect, useState } from "react";
import { notifyManager, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../api/http";

/**
 * What is read of a revision answers 404 once a newer index has replaced it, so a 404 asks the repository which one is
 * current. A thing that is merely not in the revision answers the same, and the question then changes nothing.
 */
export function useRevisionGone(error: unknown) {
  const queryClient = useQueryClient();
  const gone = error instanceof ApiError && error.status === 404;
  useEffect(() => {
    if (gone) void queryClient.invalidateQueries({ queryKey: ["repositories"] });
  }, [gone, queryClient]);
}

/**
 * For a page that has something to say only if the revision it knows of is still the current one: asks once for each
 * `doubt`, and says whether the answer has come. Polls that come later do not make it a question again.
 */
export function useRevisionAsked(repositoryId: number, doubt: unknown): boolean {
  const queryClient = useQueryClient();
  const [answered, setAnswered] = useState<unknown>();
  useEffect(() => {
    if (doubt === undefined) return;
    // Refetched, not invalidated: as the page mounts, nothing listens to the repository yet.
    void queryClient.refetchQueries({ queryKey: ["repositories", "one", repositoryId], exact: true }).then(() => {
      // In the queue of what the answer itself set off, so that the page has it by the time this is told.
      notifyManager.schedule(() => setAnswered(() => doubt));
    });
  }, [repositoryId, doubt, queryClient]);
  return doubt !== undefined && answered === doubt;
}
