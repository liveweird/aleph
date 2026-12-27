import { Alert, Anchor, Group, MultiSelect, Select, Stack, Table, Text } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { useQuery } from "@tanstack/react-query";
import { IconListSearch } from "@tabler/icons-react";
import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import { listElements, type ElementOrigin, type ElementSummary } from "../api/elements";
import type { RepositoryResponse } from "../api/repositories";
import CertainCount from "../components/CertainCount";
import ClearableTextInput from "../components/ClearableTextInput";
import CodeText from "../components/CodeText";
import DataTable from "../components/DataTable";
import ElementLink from "../components/ElementLink";
import ElementPanel from "../components/ElementPanel";
import EmptyState from "../components/EmptyState";
import FilterPanel from "../components/FilterPanel";
import GraphCategoryGlyph from "../components/GraphCategoryGlyph";
import IndexStateNotice from "../components/IndexStateNotice";
import PaginationBar from "../components/PaginationBar";
import RepositoryFrame from "../components/RepositoryFrame";
import SortHeader from "../components/SortHeader";
import TableLoadingRow from "../components/TableLoadingRow";
import { useElementSelection } from "../hooks/useElementSelection";
import { useKinds } from "../hooks/useKinds";
import { usePagedSort } from "../hooks/usePagedSort";
import { useRevision } from "../hooks/useRevision";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { isString, isStringArray, useStoredState } from "../hooks/useStoredState";
import { formatCount } from "../utils/format";
import { CATEGORY_LABELS } from "../utils/graphLabels";
import { ELEMENT_CATEGORIES, type ElementCategory } from "../utils/graphModel";
import { ORIGIN_LABELS } from "../utils/indexLabels";
import { loadErrorMessage } from "../utils/saveError";

const SETTINGS_KEY = "elements";
/** What is written in the code, not what holds it: the categories the list starts with, without test code. */
const DECLARATIONS: ElementCategory[] = ["TYPE", "EXTENSION", "CALLABLE", "VALUE"];
const isDeclarations = (categories: string[]) =>
  categories.length === DECLARATIONS.length && DECLARATIONS.every((category) => categories.includes(category));
const SORT_FIELDS = ["name", "qualifiedName", "depIn", "depOut"] as const;
type SortField = (typeof SORT_FIELDS)[number];

// External elements are there so that a dependency has an end; the list starts with the repository's own.
const DECLARED = ["own", "external", "any"] as const;
type Declared = (typeof DECLARED)[number];
const DECLARED_LABELS: Record<Declared, ParseKeys> = {
  own: "elements.declared.own",
  external: "elements.declared.external",
  any: "elements.declared.any",
};
const EXTERNAL: Record<Declared, boolean | undefined> = { own: false, external: true, any: undefined };
const isDeclared = (value: unknown): boolean => DECLARED.includes(value as Declared);
const isTest = (value: unknown): boolean => value === "" || value === "true" || value === "false";
const ORIGINS = Object.keys(ORIGIN_LABELS) as ElementOrigin[];
const isOrigin = (value: unknown): boolean => value === "" || ORIGINS.includes(value as ElementOrigin);

function useElementFilters() {
  const [name, setName] = useStoredState(`${SETTINGS_KEY}.filter.name`, "", isString);
  const [categories, setCategories] = useStoredState<string[]>(
    `${SETTINGS_KEY}.filter.categories`,
    DECLARATIONS,
    isStringArray,
  );
  const [kinds, setKinds] = useStoredState<string[]>(`${SETTINGS_KEY}.filter.kinds`, [], isStringArray);
  const [declared, setDeclared] = useStoredState<Declared>(`${SETTINGS_KEY}.filter.declared`, "own", isDeclared);
  const [test, setTest] = useStoredState<"" | "true" | "false">(`${SETTINGS_KEY}.filter.test`, "false", isTest);
  const [origin, setOrigin] = useStoredState<ElementOrigin | "">(`${SETTINGS_KEY}.filter.origin`, "", isOrigin);
  return {
    name,
    setName,
    categories: categories.filter((value): value is ElementCategory =>
      (ELEMENT_CATEGORIES as readonly string[]).includes(value),
    ),
    setCategories,
    kinds,
    setKinds,
    declared,
    setDeclared,
    test,
    setTest,
    origin,
    setOrigin,
  };
}

function Filters({ filters }: { filters: ReturnType<typeof useElementFilters> }) {
  const { t } = useTranslation();
  const { elementKinds } = useKinds();
  const active = [
    filters.name.trim(),
    !isDeclarations(filters.categories),
    filters.kinds.length > 0,
    filters.declared !== "own",
    filters.test !== "false",
    filters.origin,
  ].filter(Boolean).length;
  // Two plugins may give their kinds one word; the id then tells them apart.
  const labels = (elementKinds ?? []).map((kind) => kind.label);
  const kindOptions = (elementKinds ?? []).map((kind) => ({
    value: kind.kind,
    label: labels.indexOf(kind.label) === labels.lastIndexOf(kind.label) ? kind.label : `${kind.label} (${kind.kind})`,
  }));
  return (
    <FilterPanel activeFilterCount={active} storageKey={SETTINGS_KEY}>
      <ClearableTextInput
        label={t("common.field.name")}
        value={filters.name}
        onChange={filters.setName}
        clearLabel={t("common.filter.clearName")}
      />
      <MultiSelect
        label={t("elements.category")}
        value={filters.categories}
        onChange={filters.setCategories}
        data={ELEMENT_CATEGORIES.map((value) => ({ value, label: t(CATEGORY_LABELS[value]) }))}
        clearable
        clearButtonProps={{ "aria-label": t("elements.clearCategory") }}
        w={260}
      />
      <MultiSelect
        label={t("elements.kind")}
        value={filters.kinds}
        onChange={filters.setKinds}
        data={kindOptions}
        searchable
        clearable
        clearButtonProps={{ "aria-label": t("elements.clearKind") }}
        w={260}
      />
      <Select
        label={t("elements.declared.label")}
        value={filters.declared}
        onChange={(value) => filters.setDeclared(value as Declared)}
        allowDeselect={false}
        data={DECLARED.map((value) => ({ value, label: t(DECLARED_LABELS[value]) }))}
      />
      <Select
        label={t("elements.test.label")}
        value={filters.test}
        onChange={(value) => filters.setTest(value as "" | "true" | "false")}
        allowDeselect={false}
        data={[
          { value: "", label: t("common.state.any") },
          { value: "false", label: t("elements.test.without") },
          { value: "true", label: t("elements.test.only") },
        ]}
      />
      <Select
        label={t("elements.origin.label")}
        value={filters.origin}
        onChange={(value) => filters.setOrigin(value as ElementOrigin | "")}
        allowDeselect={false}
        data={[
          { value: "", label: t("common.state.any") },
          ...ORIGINS.map((value) => ({ value, label: t(ORIGIN_LABELS[value]) })),
        ]}
      />
    </FilterPanel>
  );
}

/** What the list leaves out as it starts, said so that nobody takes it for everything, with the way to show it. */
function LeftOut({ containers, tests, onShow }: { containers: boolean; tests: boolean; onShow: () => void }) {
  const { t } = useTranslation();
  if (!containers && !tests) return null;
  let words: ParseKeys = "elements.leftOut.tests";
  if (containers) words = tests ? "elements.leftOut.both" : "elements.leftOut.containers";
  return (
    <Text size="sm">
      {t(words)}{" "}
      <Anchor component="button" type="button" size="sm" underline="always" onClick={onShow}>
        {t(containers ? "elements.leftOut.show" : "elements.leftOut.showTests")}
      </Anchor>
    </Text>
  );
}

function Elements({ repositoryId, revisionId }: { repositoryId: number; revisionId: number }) {
  const { t, i18n } = useTranslation();
  const filters = useElementFilters();
  const { elementKinds, elementKindLabel } = useKinds();
  const [debouncedName] = useDebouncedValue(filters.name, 300);
  const selection = useElementSelection(revisionId);
  const revision = useRevision(revisionId);
  const { categories, declared, test, origin } = filters;
  // A kind stored on this device that no plugin declares any more would be refused.
  const kinds = elementKinds
    ? filters.kinds.filter((value) => elementKinds.some((kind) => kind.kind === value))
    : filters.kinds;
  // A kind that is asked for says what is wanted: the categories the list starts with do not narrow it further.
  const asStarted = isDeclarations(categories);
  const asked = asStarted && kinds.length > 0 ? [] : categories;
  const filterKey = [debouncedName, asked.join(), kinds.join(), declared, test, origin];

  // The most used first: by name, the list would start with a page of anonymous objects.
  const { page, setPage, pageSize, setPageSize, sortField, sortDir, sortParam, toggleSort } = usePagedSort<SortField>(
    "depIn",
    [...filterKey, revisionId, repositoryId],
    { key: SETTINGS_KEY, sortFields: SORT_FIELDS },
    "desc",
  );

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["elements", revisionId, page, pageSize, sortParam, ...filterKey],
    queryFn: () =>
      listElements(revisionId, {
        page,
        pageSize,
        sort: sortParam,
        q: debouncedName || undefined,
        category: asked,
        kind: kinds,
        external: EXTERNAL[declared],
        test: test === "" ? undefined : test === "true",
        origin: origin || undefined,
      }),
    // Never across revisions: another one numbers its elements anew, so an old row would open the wrong element.
    placeholderData: (previous, query) => (query?.queryKey[1] === revisionId ? previous : undefined),
  });
  useRevisionGone(error);
  const withoutReferences = revision.data?.files.withoutReferences ?? 0;

  const bound = revision.data && revision.data.dependencies !== undefined;
  const resolved = revision.data && revision.data.resolution !== undefined;
  const sortHeader = (field: SortField, label: string) => (
    <SortHeader field={field} label={label} activeField={sortField} activeDir={sortDir} onToggle={toggleSort} />
  );

  const renderRow = (element: ElementSummary) => (
    <Table.Tr key={element.id}>
      <Table.Td style={{ minWidth: 140 }}>
        <ElementLink name={element.name} onOpen={() => selection.open(element.id)} />
        {(element.test || element.external) && (
          <Text size="xs" c="dimmed">
            {[element.test && t("graph.node.test"), element.external && t("graph.node.external")]
              .filter(Boolean)
              .join(", ")}
          </Text>
        )}
      </Table.Td>
      <Table.Td style={{ minWidth: 200 }}>
        <Text size="sm" ff="monospace">
          <CodeText text={element.qualifiedName} />
        </Text>
      </Table.Td>
      <Table.Td>
        <Group gap={6} wrap="nowrap">
          <GraphCategoryGlyph category={element.category} />
          <Text size="sm">{elementKindLabel(element.kind)}</Text>
        </Group>
      </Table.Td>
      <Table.Td>
        <CertainCount totals={element.usedBy} computed={bound} />
      </Table.Td>
      <Table.Td>
        <CertainCount totals={element.dependsOn} computed={bound} />
      </Table.Td>
      <Table.Td>
        {resolved === false && element.unresolved === 0 ? (
          <Text size="sm" c="dimmed">
            {t("indexing.notComputed")}
          </Text>
        ) : (
          formatCount(element.unresolved, i18n.resolvedLanguage)
        )}
      </Table.Td>
    </Table.Tr>
  );

  const renderBody = () => {
    if (isLoading && !data) return <TableLoadingRow colSpan={6} />;
    if (data && data.items.length > 0) return data.items.map(renderRow);
    if (isError) return null;
    return (
      <Table.Tr>
        <Table.Td colSpan={6}>
          <EmptyState icon={IconListSearch} label={t("elements.noMatch")} />
        </Table.Td>
      </Table.Tr>
    );
  };

  return (
    <Stack gap="md">
      <Text size="sm" c="dimmed">
        {declared === "own" && `${t("elements.ownOnly")} `}
        {t("elements.countsHint")}
      </Text>
      {revision.data && revision.data.elements === undefined && (
        <Alert color="gray" variant="light">
          {t("indexing.overview.elementsNotComputed")}
        </Alert>
      )}
      <LeftOut
        containers={asStarted && kinds.length === 0}
        tests={test === "false"}
        onShow={() => {
          if (asStarted) filters.setCategories([]);
          if (test === "false") filters.setTest("");
        }}
      />
      {withoutReferences > 0 && (
        <Alert color="gray" variant="light">
          {t("elements.withoutReferences", { value: formatCount(withoutReferences, i18n.resolvedLanguage) })}
        </Alert>
      )}
      <Filters filters={filters} />
      {selection.stale && (
        <Alert color="gray" variant="light">
          {t("elements.reindexed")}
        </Alert>
      )}
      {isError && (
        <Alert color="red" variant="light" title={t("elements.loadFailed")}>
          {loadErrorMessage(error, t)}
        </Alert>
      )}
      <Table.ScrollContainer minWidth={840}>
        <DataTable label={t("indexing.nav.elements")}>
          <Table.Thead>
            <Table.Tr>
              {sortHeader("name", t("common.field.name"))}
              {sortHeader("qualifiedName", t("elements.qualifiedName"))}
              <Table.Th>{t("elements.kind")}</Table.Th>
              {sortHeader("depIn", t("elements.usedBy"))}
              {sortHeader("depOut", t("elements.dependsOn"))}
              <Table.Th>{t("elements.unresolved")}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>{renderBody()}</Table.Tbody>
        </DataTable>
      </Table.ScrollContainer>
      <PaginationBar
        total={data?.total ?? 0}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
      <ElementPanel revisionId={revisionId} selection={selection} />
    </Stack>
  );
}

/** The elements of a repository's current revision. */
export default function RepositoryElements() {
  return (
    <RepositoryFrame>
      {(repository: RepositoryResponse) => (
        <Stack gap="md">
          <IndexStateNotice repository={repository} />
          {repository.currentRevision && (
            <Elements key={repository.id} repositoryId={repository.id} revisionId={repository.currentRevision.id} />
          )}
        </Stack>
      )}
    </RepositoryFrame>
  );
}
