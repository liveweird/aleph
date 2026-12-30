import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { listKinds } from "../api/graph";

/** The kinds that are worded here, in both languages: the reads of a setting, which each framework has one of. */
const readsSetting = (id: string): boolean => id.endsWith(".reads_setting");

/** The kinds the plugins declare, and their words. A kind that is not listed is shown by its id. */
export function useKinds() {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({ queryKey: ["kinds"], queryFn: listKinds, staleTime: Number.POSITIVE_INFINITY });
  const dependencyKinds = useMemo(
    () =>
      data?.dependencyKinds.map((kind) =>
        readsSetting(kind.kind) ? { ...kind, label: t("indexing.readsSetting") } : kind,
      ),
    [data, t],
  );
  return {
    elementKinds: data?.elementKinds,
    dependencyKinds,
    isLoading,
    elementKindLabel: (id: string) => data?.elementKinds.find((kind) => kind.kind === id)?.label ?? id,
    dependencyKindLabel: (id: string) => dependencyKinds?.find((kind) => kind.kind === id)?.label ?? id,
  };
}
