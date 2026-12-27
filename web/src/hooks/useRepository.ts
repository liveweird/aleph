import { useQuery } from "@tanstack/react-query";
import { ApiError } from "../api/http";
import { isOpenJob, pollWhile } from "../api/indexJobs";
import { getRepository } from "../api/repositories";

/** One repository, read again while an index job of it is open, so that its new revision is picked up. */
export function useRepository(id: number, enabled: boolean) {
  return useQuery({
    queryKey: ["repositories", "one", id],
    queryFn: () => getRepository(id),
    enabled,
    refetchInterval: (query) => {
      const { data, error } = query.state;
      // What was read stays beside a failure: without this, a removed repository would be asked for on and on.
      const removed = error instanceof ApiError && error.status === 404;
      return pollWhile(!removed && isOpenJob(data?.latestJob), data?.latestJob);
    },
  });
}
