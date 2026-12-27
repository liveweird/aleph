import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { ParseKeys } from "i18next";
import { requestIndexJob } from "../api/indexJobs";
import { saveErrorMessage } from "../utils/saveError";
import { showSuccessToast } from "../utils/toast";

/** A request that joins an open job says so, and says when that job is on its way out. */
function requestedMessage({ coalesced, job }: Awaited<ReturnType<typeof requestIndexJob>>): ParseKeys {
  if (!coalesced) return "indexing.toast.requested";
  return job.cancelRequestedAt === undefined ? "indexing.toast.coalesced" : "indexing.toast.coalescedCancelling";
}

/** An administrator's "Index now": the request, which row is busy with it, and why it failed. */
export function useIndexNow() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function request(repositoryId: number) {
    setError(null);
    setPendingId(repositoryId);
    try {
      const result = await requestIndexJob(repositoryId);
      showSuccessToast(t(requestedMessage(result)));
    } catch (err) {
      setError(
        saveErrorMessage(err, t, {
          notFound: "repositories.gone",
          failedStatus: "common.error.actionFailedStatus",
          failed: "common.error.actionFailed",
        }),
      );
    } finally {
      // After a failure too: what is shown may be what made it fail.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["repositories"] }),
        queryClient.invalidateQueries({ queryKey: ["index-jobs", repositoryId] }),
      ]);
      setPendingId(null);
    }
  }

  return { request, pendingId, error };
}
