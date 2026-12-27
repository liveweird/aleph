import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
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
