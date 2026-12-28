import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { getElement } from "../api/graph";
import { ApiError } from "../api/http";

/** The element of the graph page's scope. A scope that the revision does not have is lost. */
export function useScopeElement(revisionId: number, scopeId: number | undefined, lose: () => void) {
  const { data, error } = useQuery({
    queryKey: ["revisions", revisionId, "elements", scopeId],
    queryFn: () => getElement(revisionId, scopeId!),
    enabled: scopeId !== undefined,
  });
  const unknown = error instanceof ApiError && error.status === 404;
  useEffect(() => {
    if (unknown) lose();
  }, [unknown, lose]);
  return { element: scopeId === undefined ? undefined : data, unknown, error: unknown ? null : error };
}
