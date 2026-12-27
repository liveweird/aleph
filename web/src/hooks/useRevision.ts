import { useQuery } from "@tanstack/react-query";
import { getRevision } from "../api/revisions";

/** The summary of a revision. It says, among other things, what was computed for it at all. */
export function useRevision(id: number | undefined) {
  return useQuery({
    queryKey: ["revisions", id],
    queryFn: () => getRevision(id as number),
    enabled: id !== undefined,
  });
}
