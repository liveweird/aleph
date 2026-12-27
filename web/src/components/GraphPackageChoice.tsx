import { useMemo, useState } from "react";
import { Alert, Button, Select, Stack } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { IconTopologyStar3 } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { listElements, type ElementSummary } from "../api/elements";
import { formatCount } from "../utils/format";
import { revealHidden } from "../utils/hiddenText";
import { loadErrorMessage } from "../utils/saveError";
import EmptyState from "./EmptyState";

/** The most the list of packages holds at once; typing narrows it on the server. */
const OFFERED = 100;

/**
 * The words that offer [packages], by id: the name, and where two share it, the modules each lies under, such as
 * `server/main`. The outermost module is the repository's own and tells nothing apart.
 */
function packageLabels(packages: ElementSummary[], modules: ElementSummary[]): { value: string; label: string }[] {
  const byId = new Map(modules.map((module) => [module.id, module]));
  const under = (item: ElementSummary) => {
    const names: string[] = [];
    for (let at = byId.get(item.parentId!); at; at = byId.get(at.parentId!)) names.unshift(revealHidden(at.name));
    return names.slice(names.length > 1 ? 1 : 0).join("/");
  };
  return packages.map((item) => {
    const name = revealHidden(item.name);
    const module = shared(packages, item) ? under(item) : "";
    return { value: String(item.id), label: module ? `${name} · ${module}` : name };
  });
}

const shared = (packages: ElementSummary[], item: ElementSummary) =>
  packages.some((other) => other.id !== item.id && other.name === item.name);

/**
 * In place of a picture with too many files to read: a package to choose first, or the picture anyway. [test] is the
 * graph's own filter, so that no package is offered that the picture leaves out. The list is of the whole repository
 * even [inModule]: a module's packages lie under the modules inside it, which the list of elements cannot ask through.
 */
export default function GraphPackageChoice({
  revisionId,
  files,
  inModule,
  test,
  onChoose,
  onDrawAnyway,
}: {
  revisionId: number;
  files: number;
  inModule: boolean;
  test: false | undefined;
  onChoose: (packageId: number) => void;
  onDrawAnyway: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState("");
  const [q] = useDebouncedValue(search, 300);
  const packages = useQuery({
    queryKey: ["elements", revisionId, "packages", q, test],
    queryFn: () =>
      listElements(revisionId, {
        category: ["NAMESPACE"],
        external: false,
        test,
        q: q || undefined,
        sort: "name",
        pageSize: OFFERED,
      }),
    placeholderData: keepPreviousData,
  });
  const items = packages.data?.items;
  const modules = useQuery({
    queryKey: ["elements", revisionId, "modules"],
    queryFn: () => listElements(revisionId, { category: ["MODULE"], external: false, pageSize: OFFERED }),
    // Asked for only to tell two packages of one name apart.
    enabled: (items ?? []).some((item) => shared(items!, item)),
  });
  const options = useMemo(() => packageLabels(items ?? [], modules.data?.items ?? []), [items, modules.data]);

  const shown = packages.data?.items.length ?? 0;
  const total = packages.data?.total ?? 0;
  const limits = [
    ...(inModule ? [t("graph.pick.wholeRepository")] : []),
    ...(total > shown ? [t("graph.pick.cut", { shown, total })] : []),
  ];

  return (
    <Stack gap="sm" align="center">
      <EmptyState
        icon={IconTopologyStar3}
        label={t("graph.pick.tooMany", { count: formatCount(files, i18n.resolvedLanguage) })}
      />
      {packages.isError && (
        <Alert color="red" variant="light">
          {loadErrorMessage(packages.error, t)}
        </Alert>
      )}
      <Select
        label={t("graph.pick.label")}
        description={limits.join(" ") || undefined}
        data={options}
        searchable
        searchValue={search}
        onSearchChange={setSearch}
        // The server has narrowed the list already.
        filter={({ options }) => options}
        nothingFoundMessage={t("graph.pick.none")}
        onChange={(value) => value !== null && onChoose(Number(value))}
        w="min(28rem, 100%)"
        comboboxProps={{ shadow: "md" }}
      />
      <Button variant="subtle" color="gray" size="xs" onClick={onDrawAnyway}>
        {t("graph.pick.anyway")}
      </Button>
    </Stack>
  );
}
