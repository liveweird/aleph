import { useQuery } from "@tanstack/react-query";
import { listKinds } from "../api/graph";

/** The kinds the plugins declare, and their words. A kind that is not listed is shown by its id. */
export function useKinds() {
  const { data, isLoading } = useQuery({ queryKey: ["kinds"], queryFn: listKinds, staleTime: Number.POSITIVE_INFINITY });
  return {
    elementKinds: data?.elementKinds,
    dependencyKinds: data?.dependencyKinds,
    isLoading,
    elementKindLabel: (id: string) => data?.elementKinds.find((kind) => kind.kind === id)?.label ?? id,
    dependencyKindLabel: (id: string) => data?.dependencyKinds.find((kind) => kind.kind === id)?.label ?? id,
  };
}
