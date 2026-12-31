import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { listKinds } from "../api/graph";

/** The kinds that are worded here, in both languages: those that each framework has one of its own of. */
const WORDS = { reads_setting: "indexing.readsSetting", injects: "indexing.injects", joins: "indexing.joins" } as const;

function wordsOf(id: string): (typeof WORDS)[keyof typeof WORDS] | undefined {
  const name = id.slice(id.indexOf(".") + 1);
  return name === "reads_setting" || name === "injects" || name === "joins" ? WORDS[name] : undefined;
}

/** The kinds the plugins declare, and their words. A kind that is not listed is shown by its id. */
export function useKinds() {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({ queryKey: ["kinds"], queryFn: listKinds, staleTime: Number.POSITIVE_INFINITY });
  const dependencyKinds = useMemo(
    () =>
      data?.dependencyKinds.map((kind) => {
        const words = wordsOf(kind.kind);
        return words ? { ...kind, label: t(words) } : kind;
      }),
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
