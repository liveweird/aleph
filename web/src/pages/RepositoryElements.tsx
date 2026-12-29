import { useEffect, useState } from "react";
import { Alert, Group, MultiSelect, Select, Stack } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { useQuery } from "@tanstack/react-query";
import { IconListSearch } from "@tabler/icons-react";
import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { listElements, type ElementOrigin } from "../api/elements";
import type { RepositoryResponse } from "../api/repositories";
import ClearableTextInput from "../components/ClearableTextInput";
import ElementPanel from "../components/ElementPanel";
import ElementTable from "../components/ElementTable";
import ElementsLeftOut, { type Show } from "../components/ElementsLeftOut";
import ElementViews from "../components/ElementViews";
import EmptyState from "../components/EmptyState";
import FilterPanel from "../components/FilterPanel";
import IndexStateNotice from "../components/IndexStateNotice";
import MeasuresNotices from "../components/MeasuresNotices";
import PaginationBar from "../components/PaginationBar";
import QueryElements from "../components/QueryElements";
import QueryPanel from "../components/QueryPanel";
import QueryToggle from "../components/QueryToggle";
import RepositoryFrame from "../components/RepositoryFrame";
import { useAppliedQuery } from "../hooks/useAppliedQuery";
import { useBudgetWait } from "../hooks/useBudgetWait";
import { useElementOrder } from "../hooks/useElementOrder";
import { useElementSelection, type ElementSelection } from "../hooks/useElementSelection";
import { useKinds } from "../hooks/useKinds";
import { usePeriod } from "../hooks/usePeriod";
import { useQuerySection } from "../hooks/useQuerySection";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { isString, isStringArray, useStoredState } from "../hooks/useStoredState";
import {
  ELEMENT_SETTINGS_KEY as SETTINGS_KEY,
  ELEMENT_VIEW_NAMES,
  ELEMENT_VIEWS,
  isElementSortField,
  isElementView,
  sameCategories,
  shownSort,
  START_VIEW,
  storeElementView,
  storeFilesBy,
  storeNameSearch,
  type ElementViewName,
} from "../utils/elementViews";
import { formatCount } from "../utils/format";
import { CATEGORY_LABELS } from "../utils/graphLabels";
import { ELEMENT_CATEGORIES, type ElementCategory } from "../utils/graphModel";
import { ORIGIN_LABELS } from "../utils/indexLabels";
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

/**
 * What the address asks the list for, put into what the list starts with, once: a view, as the links of the overview and
 * of the code map do, or a name to search, as the page of an element that is gone does.
 */
function useViewFromAddress() {
  const [search] = useSearchParams();
  const { hash } = useLocation();
  const navigate = useNavigate();
  // Before the filters and the order are read from the device.
  useState(() => {
    const view = search.get("view");
    if (isElementView(view)) storeElementView(view);
    const files = search.get("files");
    if (isElementSortField(files)) storeFilesBy(files);
    const name = search.get("q");
    if (name !== null) storeNameSearch(name);
  });
  useEffect(() => {
    // The fragment holds the query and stays, which `setSearchParams` would drop.
    if (["view", "files", "q"].some((asked) => search.has(asked))) void navigate({ search: "", hash }, { replace: true });
  }, [search, hash, navigate]);
}

function FilteredElements({
  repositoryId,
  revisionId,
  selection,
}: {
  repositoryId: number;
  revisionId: number;
  selection: ElementSelection;
}) {
  const { t, i18n } = useTranslation();
  const filters = useElementFilters();
  const { elementKinds, elementKindLabel } = useKinds();
  const [debouncedName] = useDebouncedValue(filters.name, 300);
  const { query: periodQuery, key: periodKey } = usePeriod();
  const { categories, declared, test, origin } = filters;
  // A kind stored on this device that no plugin declares any more would be refused.
  const kinds = elementKinds
    ? filters.kinds.filter((value) => elementKinds.some((kind) => kind.kind === value))
    : filters.kinds;
  // A kind that is asked for says what is wanted: the categories the list starts with do not narrow it further.
  const asked = sameCategories(categories, START_VIEW.categories) && kinds.length > 0 ? [] : categories;
  const filterKey = [debouncedName, asked.join(), kinds.join(), declared, test, origin];

  const { revision, measured, order, sortParam, awaits, page, setPage, pageSize, setPageSize, sortField, setSort } =
    useElementOrder(revisionId, [...filterKey, revisionId, repositoryId, periodKey.join()]);

  const { data, isError, error } = useQuery({
    queryKey: ["elements", revisionId, page, pageSize, sortParam, ...filterKey, ...periodKey],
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
        ...periodQuery,
      }),
    enabled: !awaits,
    // Never across revisions: another one numbers its elements anew, so an old row would open the wrong element.
    placeholderData: (previous, query) => (query?.queryKey[1] === revisionId ? previous : undefined),
  });
  useRevisionGone(error);
  const withoutReferences = revision.data?.files.withoutReferences ?? 0;
  // What the rows on screen counted, which is not the period asked for while that is on its way.
  const period = data?.period;
  // Only files and types have it, so a list without them has no such column, unless it is ordered by it.
  const reach = asked.length === 0 || asked.includes("FILE") || asked.includes("TYPE") || order.field === "recentReaching";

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
    <>
      <ElementViews
        active={activeView}
        explained={activeView !== undefined && explained[activeView]}
        inPeriod={period !== undefined}
        onChoose={chooseView}
      />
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
      {period?.commits === 0 && (
        <Alert color="gray" variant="light">
          {t("period.none")}
        </Alert>
      )}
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
      <ElementTable
        elements={data?.items}
        failed={isError}
        loading={!data || revision.isPending}
        empty={<EmptyState icon={IconListSearch} label={t("elements.noMatch")} />}
        measured={measured}
        order={order}
        onSort={setSort}
        reach={reach}
        inPeriod={period !== undefined}
        revision={revision.data}
        onOpen={selection.open}
      />
      <PaginationBar
        total={data?.total ?? 0}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
    </>
  );
}

/** The list of one repository: what its filters choose, or what the query of its address does. */
function Elements({ repositoryId, revisionId }: { repositoryId: number; revisionId: number }) {
  // Before the filters and the order are read from the device.
  useViewFromAddress();
  const query = useAppliedQuery();
  const selection = useElementSelection(revisionId);
  const budget = useBudgetWait();
  const section = useQuerySection(repositoryId, revisionId, query);
  return (
    <Stack gap="md">
      <Stack gap="sm">
        <Group>
          <QueryToggle section={section} />
        </Group>
        <QueryPanel section={section} repositoryId={repositoryId} page="elements" waiting={budget.waiting} />
      </Stack>
      {query.applied === undefined ? (
        <FilteredElements repositoryId={repositoryId} revisionId={revisionId} selection={selection} />
      ) : (
        <QueryElements
          key={`${revisionId} ${query.applied}`}
          revisionId={revisionId}
          query={query.applied}
          selection={selection}
          budget={budget}
        />
      )}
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
