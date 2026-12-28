import { useEffect, useState } from "react";
import { keepPreviousData, useQuery, type QueryKey } from "@tanstack/react-query";
import { ApiError } from "../api/http";
import { queryRefusal } from "../utils/queryRefusal";
import type { BudgetWait } from "./useBudgetWait";
import { useRevisionGone } from "./useRevisionGone";

/**
 * How long an answer that nothing shows is kept, so that coming back to it costs no query time. An answer of a picture
 * can be a megabyte, so not for as long as the page lives; a sign-in change clears it sooner.
 */
const ANSWER_KEPT_MS = 60 * 60_000;

/**
 * An answer to a query, a page of it or its picture. A revision does not change, and each request takes of the user's
 * query time: nothing is asked again by itself, and nothing that was refused or failed is retried. Where a change of the
 * view is refused, `data` is still the answer before it and `previous` says so.
 */
export function useQueryAnswer<T>({
  queryKey,
  queryFn,
  enabled,
  budget,
}: {
  queryKey: QueryKey;
  queryFn: () => Promise<T>;
  enabled: boolean;
  budget: BudgetWait;
}) {
  const { data, error, errorUpdatedAt, isPlaceholderData } = useQuery({
    queryKey,
    queryFn,
    enabled,
    placeholderData: keepPreviousData,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: ANSWER_KEPT_MS,
    retry: false,
    retryOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  // The last answer that was shown, and that there was an end to asking at all. Adjusted while rendering, so that no
  // frame is without it.
  const [last, setLast] = useState<{ answer?: T }>();
  if (data !== undefined && !isPlaceholderData) {
    if (last?.answer !== data) setLast({ answer: data });
  } else if (error && !last) {
    setLast({});
  }
  useRevisionGone(error);
  const spent = queryRefusal(error) === "spent";
  /** When query time is back, where it was used up; else 0. */
  const deadline = spent ? errorUpdatedAt + ((error as ApiError).retryAfter ?? 1) * 1000 : 0;
  const { wait } = budget;
  useEffect(() => {
    if (deadline) wait(deadline);
  }, [deadline, wait]);
  const before = error ? last?.answer : undefined;
  return {
    data: data ?? before,
    error,
    deadline,
    /** Whether what is shown is the answer before the one that is on its way. */
    stale: isPlaceholderData,
    /** Whether what is shown is the answer before the one that was refused or failed. */
    previous: before !== undefined,
    /** Whether an answer, or the lack of one, has ever come. */
    answered: data !== undefined || error !== null || last !== undefined,
    /** Whether the query itself is wrong, so that nothing about the view can change what is refused. */
    invalid: queryRefusal(error) === "invalid",
  };
}
