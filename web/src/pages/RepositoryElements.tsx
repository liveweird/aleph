import { useEffect, useState } from "react";
import { Alert, Group, MultiSelect, Select, Stack, Table, Text } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { useQuery } from "@tanstack/react-query";
import { IconListSearch } from "@tabler/icons-react";
import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { listElements, type ElementOrigin, type ElementSummary } from "../api/elements";
import type { RepositoryResponse } from "../api/repositories";
import type { Revision } from "../api/revisions";
import CertainCount from "../components/CertainCount";
import ClearableTextInput from "../components/ClearableTextInput";
import CodeText from "../components/CodeText";
import ColumnHelp from "../components/ColumnHelp";
import DataTable from "../components/DataTable";
import ElementLink from "../components/ElementLink";
import ElementPanel from "../components/ElementPanel";
import ElementsLeftOut, { type Show } from "../components/ElementsLeftOut";
import ElementViews from "../components/ElementViews";
import EmptyState from "../components/EmptyState";
import FilterPanel from "../components/FilterPanel";
import GraphCategoryGlyph from "../components/GraphCategoryGlyph";
import IndexStateNotice from "../components/IndexStateNotice";
import PaginationBar from "../components/PaginationBar";
import RepositoryFrame from "../components/RepositoryFrame";
import Score from "../components/Score";
import SortHeader from "../components/SortHeader";
import TableLoadingRow from "../components/TableLoadingRow";
import { useElementSelection } from "../hooks/useElementSelection";
import { useKinds } from "../hooks/useKinds";
import { usePagedSort } from "../hooks/usePagedSort";
import { useRevision } from "../hooks/useRevision";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { isString, isStringArray, useStoredState } from "../hooks/useStoredState";
import {
  awaitsMeasures,
  ELEMENT_SETTINGS_KEY as SETTINGS_KEY,
  ELEMENT_SORT_FIELDS,
  ELEMENT_VIEW_NAMES,
  ELEMENT_VIEWS,
  isElementSortField,
  isElementView,
  measuredBy,
  sameCategories,
  shownSort,
  START_VIEW,
  storeElementView,
  storeFilesBy,
  type ElementSortField,
  type ElementViewName,
  type Measured,
} from "../utils/elementViews";
import { formatCount, formatDecimal } from "../utils/format";
import { CATEGORY_LABELS } from "../utils/graphLabels";
import { ELEMENT_CATEGORIES, type ElementCategory } from "../utils/graphModel";
import { ORIGIN_LABELS } from "../utils/indexLabels";
import { historyGapLabel, noReferencesRead, UNMEASURED_LABELS, unmeasured, unreadFiles } from "../utils/measures";
import { loadErrorMessage } from "../utils/saveError";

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
    START_VIEW.categories,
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
    !sameCategories(filters.categories, START_VIEW.categories),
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

/** What this list cannot show of the measures, and why. */
function MeasuresNotices({
  revision,
  measured,
  byScore,
  containers,
}: {
  revision: Revision;
  measured: Measured;
  /** Whether the list is asked to be ordered by the scores. */
  byScore: boolean;
  /** Whether packages or modules can be among the rows. */
  containers: boolean;
}) {
  const { t, i18n } = useTranslation();
  const why = unmeasured(revision);
  const unread = unreadFiles(revision);
  const notices: string[] = [];
  if (why === "NOTHING_READ") {
    notices.push(t(UNMEASURED_LABELS[why]));
  } else {
    // Where the references of no file were read, one notice says it, and none asks to index again.
    if (noReferencesRead(revision) && (why || measured.fan === false)) {
      notices.push(t("measures.notice.noReferences"));
    } else if (why) {
      notices.push(t("measures.notice.indexAgain"));
    } else if (measured.fan === false) {
      notices.push(t("measures.notice.noFan"));
    }
    if (!why && measured.changes === false) {
      const gap = historyGapLabel(revision);
      notices.push(gap ? `${t("measures.notice.noHistory")} ${t(gap)}` : t("measures.notice.noChanges"));
    }
    // Without a history at all the notice above says it.
    if (!why && measured.changes === true && measured.reach === false) notices.push(t("codeMap.notCounted"));
    if (byScore && measured.complexity === false) notices.push(t("measures.notice.noComplexity"));
    if (!why && containers && unread > 0) {
      notices.push(t("measures.notice.lowerBound", { value: formatCount(unread, i18n.resolvedLanguage) }));
    }
  }
  return notices.map((notice) => (
    <Alert key={notice} color="gray" variant="light">
      {notice}
    </Alert>
  ));
}

/** A row of the list. `places` says that it counts places, not elements: the revision has no fan numbers. */
function ElementRow({
  element,
  places,
  reach,
  bound,
  resolved,
  onOpen,
}: {
  element: ElementSummary;
  places: boolean;
  /** Whether the list has the column of the changes that reached many others. */
  reach: boolean;
  bound: boolean | undefined;
  resolved: boolean | undefined;
  onOpen: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { elementKindLabel } = useKinds();
  const { complexity, fan, changes } = element.measures ?? {};
  const notMeasured = (
    <Text size="sm" c="dimmed">
      {t("measures.notMeasured")}
    </Text>
  );
  const counterparts = (sure: number, possible: number) => (
    <CertainCount totals={{ exact: sure, container: 0, candidate: possible }} computed />
  );
  return (
    <Table.Tr>
      <Table.Td style={{ minWidth: 140 }}>
        <ElementLink name={element.name} onOpen={onOpen} />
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
      <Table.Td>{complexity ? <Score score={complexity} /> : notMeasured}</Table.Td>
      <Table.Td>
        {places && <CertainCount totals={element.usedBy} computed={bound} />}
        {!places && (fan ? counterparts(fan.fanIn, fan.possibleFanIn) : notMeasured)}
      </Table.Td>
      <Table.Td>
        {places && <CertainCount totals={element.dependsOn} computed={bound} />}
        {!places && (fan ? counterparts(fan.fanOut, fan.possibleFanOut) : notMeasured)}
      </Table.Td>
      {reach && (
        <Table.Td>
          {changes?.reaching === undefined ? (
            // Nothing else can have it, which is not that it was not measured.
            (element.category === "FILE" || element.category === "TYPE") && notMeasured
          ) : (
            <>
              {formatDecimal(changes.recentReaching ?? 0, i18n.resolvedLanguage)}{" "}
              <Text span size="xs" c="dimmed">
                {t("measures.reachedOf", { value: formatCount(changes.reaching, i18n.resolvedLanguage) })}
              </Text>
            </>
          )}
        </Table.Td>
      )}
      <Table.Td>{changes ? formatCount(changes.total, i18n.resolvedLanguage) : notMeasured}</Table.Td>
      <Table.Td>{changes ? formatDecimal(changes.recent, i18n.resolvedLanguage) : notMeasured}</Table.Td>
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
}

/** A view asked for in the address, as the links of the overview and of the code map do, put into what the list starts with, once. */
function useViewFromAddress() {
  const [search, setSearch] = useSearchParams();
  // Before the filters and the order are read from the device.
  useState(() => {
    const view = search.get("view");
    if (isElementView(view)) storeElementView(view);
    const files = search.get("files");
    if (isElementSortField(files)) storeFilesBy(files);
  });
  useEffect(() => {
    if (search.has("view") || search.has("files")) setSearch({}, { replace: true });
  }, [search, setSearch]);
}

function Elements({ repositoryId, revisionId }: { repositoryId: number; revisionId: number }) {
  const { t, i18n } = useTranslation();
  useViewFromAddress();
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
  const asked = sameCategories(categories, START_VIEW.categories) && kinds.length > 0 ? [] : categories;
  const filterKey = [debouncedName, asked.join(), kinds.join(), declared, test, origin];

  // The most depended on first: by name, the list would start with a page of anonymous objects.
  const { page, setPage, pageSize, setPageSize, sortField, sortDir, setSort } = usePagedSort<ElementSortField>(
    START_VIEW.field,
    [...filterKey, revisionId, repositoryId],
    { key: SETTINGS_KEY, sortFields: ELEMENT_SORT_FIELDS },
    START_VIEW.dir,
  );
  const measured = measuredBy(revision.data, revision.isError);
  const order = shownSort(sortField, sortDir, measured);
  const sortParam = `${order.dir === "desc" ? "-" : ""}${order.field}`;

  const { data, isError, error } = useQuery({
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
    enabled: !awaitsMeasures(sortField, measured),
    // Never across revisions: another one numbers its elements anew, so an old row would open the wrong element.
    placeholderData: (previous, query) => (query?.queryKey[1] === revisionId ? previous : undefined),
  });
  useRevisionGone(error);
  const withoutReferences = revision.data?.files.withoutReferences ?? 0;
  const places = measured.fan === false;
  // Only files and types have it, so a list without them has no such column, unless it is ordered by it.
  const reach = asked.length === 0 || asked.includes("FILE") || asked.includes("TYPE") || order.field === "recentReaching";
  const columns = reach ? 10 : 9;

  const bound = revision.data && revision.data.dependencies !== undefined;
  const resolved = revision.data && revision.data.resolution !== undefined;
  const about = (label: string, words: ParseKeys) => <ColumnHelp column={label}>{t(words)}</ColumnHelp>;
  const sortHeader = (field: ElementSortField, label: string, help?: ParseKeys) => (
    <SortHeader
      help={help && about(label, help)}
      field={field}
      label={label}
      activeField={order.field}
      activeDir={order.dir}
      // Against the order that is shown, which is not the stored one where a measure is missing.
      onToggle={(chosen) => setSort(chosen, chosen === order.field && order.dir === "asc" ? "desc" : "asc")}
    />
  );

  // Without the measure the column stays, says so in every row and orders nothing.
  const measureHeader = (field: ElementSortField, label: string, help: ParseKeys, there: boolean | undefined) =>
    there === false ? (
      <Table.Th aria-label={label}>
        <Group gap={2} wrap="nowrap">
          {label}
          {about(label, help)}
        </Group>
      </Table.Th>
    ) : (
      sortHeader(field, label, help)
    );

  const chooseView = (name: ElementViewName) => {
    const view = ELEMENT_VIEWS[name];
    filters.setCategories(view.categories);
    filters.setKinds([]);
    filters.setDeclared("own");
    filters.setTest(view.test);
    filters.setOrigin(view.origin);
    setSort(view.field, view.dir);
  };
  const activeView = ELEMENT_VIEW_NAMES.find((name) => {
    const view = ELEMENT_VIEWS[name];
    const wanted = shownSort(view.field, view.dir, measured);
    return (
      sameCategories(categories, view.categories) &&
      kinds.length === 0 &&
      declared === "own" &&
      test === view.test &&
      origin === view.origin &&
      wanted.field === order.field &&
      wanted.dir === order.dir
    );
  });
  const explained: Record<ElementViewName, boolean> = {
    hardest: measured.complexity === true,
    dependedOn: measured.fan === true,
    reaches: measured.fan === true,
    hotspots: measured.changes === true,
    shared: measured.reach === true,
  };

  const renderBody = () => {
    if (data && data.items.length > 0) {
      return data.items.map((element) => (
        <ElementRow
          key={element.id}
          element={element}
          places={places}
          reach={reach}
          bound={bound}
          resolved={resolved}
          onOpen={() => selection.open(element.id)}
        />
      ));
    }
    if (isError) return null;
    // Until the revision is here, what an empty list means is not known.
    if (!data || revision.isPending) return <TableLoadingRow colSpan={columns} />;
    return (
      <Table.Tr>
        <Table.Td colSpan={columns}>
          <EmptyState icon={IconListSearch} label={t("elements.noMatch")} />
        </Table.Td>
      </Table.Tr>
    );
  };
  const show = (what: Show) => {
    if (what !== "tests") filters.setCategories([]);
    filters.setTest("");
    if (what !== "all") return;
    filters.setName("");
    filters.setKinds([]);
    filters.setDeclared("any");
    filters.setOrigin("");
  };

  return (
    <Stack gap="md">
      <ElementViews active={activeView} explained={activeView !== undefined && explained[activeView]} onChoose={chooseView} />
      {revision.data && revision.data.elements === undefined && (
        <Alert color="gray" variant="light">
          {t("indexing.overview.elementsNotComputed")}
        </Alert>
      )}
      <ElementsLeftOut
        narrowing={{
          categories: asked,
          kinds: kinds.map(elementKindLabel),
          name: debouncedName,
          declared,
          test,
          origin,
        }}
        onShow={show}
      />
      {withoutReferences > 0 && (
        <Alert color="gray" variant="light">
          {t("elements.withoutReferences", { value: formatCount(withoutReferences, i18n.resolvedLanguage) })}
        </Alert>
      )}
      {revision.data && (
        <MeasuresNotices
          revision={revision.data}
          measured={measured}
          byScore={sortField === "cognitive"}
          containers={asked.length === 0 || asked.includes("MODULE") || asked.includes("NAMESPACE")}
        />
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
      <Table.ScrollContainer minWidth={reach ? 1240 : 1120}>
        <DataTable label={t("indexing.nav.elements")}>
          <Table.Thead>
            <Table.Tr>
              {sortHeader("name", t("common.field.name"))}
              {sortHeader("qualifiedName", t("elements.qualifiedName"))}
              <Table.Th>{t("elements.kind")}</Table.Th>
              {measureHeader("cognitive", t("measures.column.cognitive"), "measures.explain.cognitive", measured.complexity)}
              {places
                ? sortHeader("depIn", t("measures.column.usedByPlaces"), "measures.explain.usedByPlaces")
                : sortHeader("fanIn", t("elements.usedBy"), "measures.explain.usedBy")}
              {places
                ? sortHeader("depOut", t("measures.column.dependsOnPlaces"), "measures.explain.dependsOnPlaces")
                : sortHeader("fanOut", t("measures.column.uses"), "measures.explain.uses")}
              {reach &&
                measureHeader("recentReaching", t("measures.column.reached"), "measures.explain.reached", measured.reach)}
              {measureHeader("changes", t("measures.column.changes"), "measures.explain.changes", measured.changes)}
              {measureHeader("recentChanges", t("measures.column.recent"), "measures.explain.recent", measured.changes)}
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
