import { useMemo } from "react";
import { useKinds } from "./useKinds";

/** What a picture needs of the plugins' kinds: the dependency kinds it can filter by, and every kind's words. */
export function useGraphKinds() {
  const kinds = useKinds();
  const dependencyKinds = useMemo(() => kinds.dependencyKinds ?? [], [kinds.dependencyKinds]);
  const kindIds = useMemo(() => dependencyKinds.map((k) => k.kind), [dependencyKinds]);
  const kindLabels = useMemo(
    () => new Map([...(kinds.elementKinds ?? []), ...dependencyKinds].map((k) => [k.kind, k.label])),
    [kinds.elementKinds, dependencyKinds],
  );
  return { dependencyKinds, kindIds, kindLabels, isLoading: kinds.isLoading };
}
