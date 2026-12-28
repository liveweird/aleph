import { useDebouncedValue } from "@mantine/hooks";
import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";
import { checkQuery, type QueryDiagnostic } from "../api/queries";

const NONE: QueryDiagnostic[] = [];

/** One answer for each text: the words of a query are those of the server's plugins, which do not change under it. */
export const queryCheckOptions = (text: string) =>
  queryOptions({
    queryKey: ["query-check", text],
    queryFn: ({ signal }) => checkQuery(text, signal),
    staleTime: Number.POSITIVE_INFINITY,
  });

/**
 * What is wrong with the text being written, asked 300 ms after the last key. Each text has its own place in the cache,
 * so an older answer cannot overwrite a newer one. The findings of the text before stay until the new ones are here.
 */
export function useQueryCheck(draft: string): { findings: QueryDiagnostic[]; failed: boolean } {
  const [debounced] = useDebouncedValue(draft, 300);
  const idle = draft.trim() === "" || debounced.trim() === "";
  const { data, isError } = useQuery({
    ...queryCheckOptions(debounced),
    enabled: debounced.trim() !== "",
    placeholderData: keepPreviousData,
  });
  return { findings: idle ? NONE : (data?.diagnostics ?? NONE), failed: !idle && isError };
}
