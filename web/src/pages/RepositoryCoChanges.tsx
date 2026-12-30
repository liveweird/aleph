import { useId, useState } from "react";
import { Alert, Button, Group, MultiSelect, Stack, Table, Text } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { useQuery } from "@tanstack/react-query";
import { IconArrowsExchange } from "@tabler/icons-react";
import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import {
  listCoChangeCommits,
  listCoChanges,
  type CoChange,
  type CoChangedFile,
  type FileDependency,
  type SetAside,
} from "../api/coChanges";
import type { RepositoryResponse } from "../api/repositories";
import ClearableTextInput from "../components/ClearableTextInput";
import CoChangedPath from "../components/CoChangedPath";
import CoChangesLeftOut from "../components/CoChangesLeftOut";
import CoChangeViews from "../components/CoChangeViews";
import ColumnHelp from "../components/ColumnHelp";
import CommitList from "../components/CommitList";
import DataTable from "../components/DataTable";
import ElementPanel from "../components/ElementPanel";
import EmptyState from "../components/EmptyState";
import FilterPanel from "../components/FilterPanel";
import IndexStateNotice from "../components/IndexStateNotice";
import PaginationBar from "../components/PaginationBar";
import RepositoryFrame from "../components/RepositoryFrame";
import TableLoadingRow from "../components/TableLoadingRow";
import WholeHistoryButton from "../components/WholeHistoryButton";
import { useElementSelection } from "../hooks/useElementSelection";
import { useFirstPageOn } from "../hooks/useFirstPageOn";
import { usePeriod } from "../hooks/usePeriod";
import { usePagedSort } from "../hooks/usePagedSort";
import { useRevision } from "../hooks/useRevision";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { isString, isStringArray, useStoredState } from "../hooks/useStoredState";
import {
  CO_CHANGE_VIEW_NAMES,
  CO_CHANGE_VIEWS,
  DEPENDENCIES,
  DEPENDENCY_LABELS,
  lift,
  sameChoice,
  SET_ASIDE_LABELS,
  SET_ASIDES,
  START_VIEW,
  type CoChangeViewName,
} from "../utils/coChanges";
import { formatCount, formatDecimal, formatShare } from "../utils/format";
import { revealHidden } from "../utils/hiddenText";
import { historyGapLabel } from "../utils/measures";
import { loadErrorMessage } from "../utils/saveError";

const SETTINGS_KEY = "coChanges";
/** Those that are always there; what sets a pair aside is one more. */
const COLUMNS = 7;

function useCoChangeFilters() {
  const [path, setPath] = useStoredState(`${SETTINGS_KEY}.filter.path`, "", isString);
  const [dependency, setDependency] = useStoredState<string[]>(
    `${SETTINGS_KEY}.filter.dependency`,
    START_VIEW.dependency,
    isStringArray,
  );
  const [setAside, setSetAside] = useStoredState<string[]>(
    `${SETTINGS_KEY}.filter.setAside`,
    START_VIEW.setAside,
    isStringArray,
  );
  return {
    path,
    setPath,
    // A value stored on this device that the contract no longer has would be refused.
    dependency: dependency.filter((value): value is FileDependency => (DEPENDENCIES as string[]).includes(value)),
    setDependency,
    setAside: setAside.filter((value): value is SetAside => (SET_ASIDES as string[]).includes(value)),
    setSetAside,
  };
}

function Filters({ filters }: { filters: ReturnType<typeof useCoChangeFilters> }) {
  const { t } = useTranslation();
  const active = [
    filters.path.trim(),
    !sameChoice(filters.dependency, START_VIEW.dependency),
    !sameChoice(filters.setAside, START_VIEW.setAside),
  ].filter(Boolean).length;
  return (
    <FilterPanel activeFilterCount={active} storageKey={SETTINGS_KEY}>
      <ClearableTextInput
        label={t("coChanges.filter.path")}
        value={filters.path}
        onChange={filters.setPath}
        clearLabel={t("coChanges.filter.clearPath")}
      />
      <MultiSelect
        label={t("coChanges.column.between")}
        value={filters.dependency}
        onChange={filters.setDependency}
        data={DEPENDENCIES.map((value) => ({ value, label: t(DEPENDENCY_LABELS[value]) }))}
        clearable
        clearButtonProps={{ "aria-label": t("coChanges.filter.clearBetween") }}
        w={260}
      />
      <MultiSelect
        label={t("coChanges.column.setAside")}
        value={filters.setAside}
        onChange={filters.setSetAside}
        data={SET_ASIDES.map((value) => ({ value, label: t(SET_ASIDE_LABELS[value]) }))}
        clearable
        clearButtonProps={{ "aria-label": t("coChanges.filter.clearSetAside") }}
        w={260}
      />
    </FilterPanel>
  );
}

/** A pair, and under it the commits that changed both files once they are asked for. */
function PairRows({
  revisionId,
  pair,
  commits,
  columns,
  asides,
  inPeriod,
  onOpen,
}: {
  revisionId: number;
  pair: CoChange;
  /** All the commits that were counted; unknown while the revision is not here. */
  commits: number | undefined;
  /** Whether the pairs are counted in a period, which has no number of commits to set a lift against. */
  inPeriod: boolean;
  columns: number;
  /** Whether the list may hold pairs that are set aside. */
  asides: boolean;
  onOpen: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const [opened, setOpened] = useState(false);
  const commitsId = useId();
  const { query, key } = usePeriod();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const files = { first: revealHidden(pair.first.path), second: revealHidden(pair.second.path) };
  const ofChanges = (file: CoChangedFile) =>
    t("coChanges.ofChanges", {
      shared: count(pair.shared),
      changes: count(file.changes),
      percent: formatShare(pair.shared, file.changes, i18n.resolvedLanguage),
    });
  return (
    <>
      <Table.Tr>
        <Table.Td style={{ minWidth: 240 }}>
          <CoChangedPath file={pair.first} onOpen={onOpen} />
        </Table.Td>
        <Table.Td style={{ minWidth: 240 }}>
          <CoChangedPath file={pair.second} onOpen={onOpen} />
        </Table.Td>
        <Table.Td>
          <Stack gap={4} align="flex-start">
            <Text size="sm">{count(pair.shared)}</Text>
            <Button
              variant="default"
              size="compact-xs"
              aria-label={t("coChanges.commits.button", files)}
              aria-expanded={opened}
              aria-controls={opened ? commitsId : undefined}
              onClick={() => setOpened(!opened)}
            >
              {t("measures.changes.show")}
            </Button>
          </Stack>
        </Table.Td>
        <Table.Td>{ofChanges(pair.first)}</Table.Td>
        <Table.Td>{ofChanges(pair.second)}</Table.Td>
        {!inPeriod && (
          <Table.Td style={{ whiteSpace: "nowrap" }}>
            {commits === undefined
              ? "—"
              : t("coChanges.lift", { value: formatDecimal(lift(pair, commits), i18n.resolvedLanguage) })}
          </Table.Td>
        )}
        <Table.Td>{t(DEPENDENCY_LABELS[pair.dependency])}</Table.Td>
        {asides && <Table.Td>{pair.setAside === "NONE" ? "—" : t(SET_ASIDE_LABELS[pair.setAside])}</Table.Td>}
      </Table.Tr>
      {opened && (
        <Table.Tr id={commitsId}>
          <Table.Td colSpan={columns}>
            <CommitList
              label={t("coChanges.commits.list", files)}
              queryKey={["co-change-commits", revisionId, pair.id, ...key]}
              onOpenElement={onOpen}
              load={(page, pageSize) => listCoChangeCommits(revisionId, pair.id, { page, pageSize, ...query })}
            />
          </Table.Td>
        </Table.Tr>
      )}
    </>
  );
}

function CoChanges({ repositoryId, revisionId }: { repositoryId: number; revisionId: number }) {
  const { t, i18n } = useTranslation();
  const filters = useCoChangeFilters();
  const { dependency, setAside } = filters;
  const [debouncedPath] = useDebouncedValue(filters.path, 300);
  const selection = useElementSelection(revisionId);
  const { period: asked, query, key } = usePeriod();
  const revision = useRevision(revisionId);
  const counted = revision.data?.history?.coChanges;
  // Not counted is not none: the list is then not there at all.
  const notCounted = revision.data !== undefined && counted === undefined;
  const filterKey = [debouncedPath, dependency.join(), setAside.join()];
  // There is one order, so the hook only pages.
  const { page, setPage, pageSize, setPageSize } = usePagedSort<"strength">(
    "strength",
    [...filterKey, revisionId, repositoryId, key.join()],
    { key: SETTINGS_KEY, sortFields: ["strength"] },
  );
  // The hook's own return to the first page comes a request late, and the period is chosen beside the list.
  useFirstPageOn(key.join(), setPage);

  const { data, isError, error } = useQuery({
    queryKey: ["co-changes", revisionId, page, pageSize, ...filterKey, ...key],
    queryFn: () =>
      listCoChanges(revisionId, { page, pageSize, q: debouncedPath || undefined, dependency, setAside, ...query }),
    enabled: !notCounted,
    // Never across revisions: another one numbers its elements and pairs anew.
    placeholderData: (previous, query) => (query?.queryKey[1] === revisionId ? previous : undefined),
  });
  useRevisionGone(error);

  if (notCounted) {
    const gap = revision.data && historyGapLabel(revision.data);
    return (
      <Alert color="gray" variant="light">
        {gap ? `${t("coChanges.notCounted.history")} ${t(gap)}` : t("coChanges.notCounted.indexAgain")}
      </Alert>
    );
  }

  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const asides = !sameChoice(setAside, ["NONE"]);
  // What the answer on screen counted, which is not the one asked for while that is on its way.
  const period = data?.period;
  // Without an answer, such as beside a refusal, what was asked for: nothing of the whole history goes beside it.
  const inPeriod = data ? period !== undefined : asked !== undefined;
  const columns = COLUMNS + (asides ? 1 : 0) - (inPeriod ? 1 : 0);
  const chooseView = (name: CoChangeViewName) => {
    filters.setDependency(CO_CHANGE_VIEWS[name].dependency);
    filters.setSetAside(CO_CHANGE_VIEWS[name].setAside);
  };
  const activeView = CO_CHANGE_VIEW_NAMES.find(
    (name) =>
      sameChoice(dependency, CO_CHANGE_VIEWS[name].dependency) && sameChoice(setAside, CO_CHANGE_VIEWS[name].setAside),
  );
  const show = (what: "asides" | "all") => {
    filters.setSetAside([]);
    if (what !== "all") return;
    filters.setDependency([]);
    filters.setPath("");
  };
  const header = (column: ParseKeys, help?: ParseKeys) => (
    // Named, or the button that explains the column would be part of its name.
    <Table.Th aria-label={t(column)}>
      <Group gap={2} wrap="nowrap">
        {t(column)}
        {help && <ColumnHelp column={t(column)}>{t(help)}</ColumnHelp>}
      </Group>
    </Table.Th>
  );

  const renderBody = () => {
    if (data && data.items.length > 0) {
      return data.items.map((pair) => (
        <PairRows
          key={`${revisionId} ${pair.id}`}
          revisionId={revisionId}
          pair={pair}
          commits={counted?.commits}
          columns={columns}
          asides={asides}
          inPeriod={inPeriod}
          onOpen={selection.open}
        />
      ));
    }
    if (isError) return null;
    // Until the revision is here, what an empty list means is not known.
    if (!data || revision.isPending) return <TableLoadingRow colSpan={columns} />;
    return (
      <Table.Tr>
        <Table.Td colSpan={columns}>
          {period?.commits === 0 ? (
            <Stack align="center" gap={0} pb="md">
              <EmptyState icon={IconArrowsExchange} label={t("period.none")} />
              <WholeHistoryButton />
            </Stack>
          ) : (
            <EmptyState icon={IconArrowsExchange} label={t("coChanges.noPair")} />
          )}
        </Table.Td>
      </Table.Tr>
    );
  };

  return (
    <Stack gap="md">
      <CoChangeViews active={activeView} onChoose={chooseView} />
      <CoChangesLeftOut dependency={dependency} setAside={setAside} q={debouncedPath} onShow={show} />
      <Text size="sm" c="dimmed">
        {period && `${t("period.commits", { count: period.commits, value: count(period.commits) })} `}
        {!inPeriod &&
          counted &&
          `${t("coChanges.counted", { commits: count(counted.commits), tooLarge: count(counted.tooLarge) })} `}
        {counted && counted.leftOut > 0 && `${t("coChanges.weakest", { value: count(counted.leftOut) })} `}
        {t("coChanges.threshold")}
      </Text>
      <Filters filters={filters} />
      {selection.stale && (
        <Alert color="gray" variant="light">
          {t("elements.reindexed")}
        </Alert>
      )}
      {(isError || revision.isError) && (
        <Alert color="red" variant="light" title={t("coChanges.loadFailed")}>
          {loadErrorMessage(error ?? revision.error, t)}
        </Alert>
      )}
      <Table.ScrollContainer minWidth={1120}>
        <DataTable label={t("indexing.nav.coChanges")}>
          <Table.Thead>
            <Table.Tr>
              {header("coChanges.column.first")}
              {header("coChanges.column.second")}
              {header("coChanges.column.shared", "coChanges.help.shared")}
              {header("coChanges.column.ofFirst", "coChanges.help.ofFirst")}
              {header("coChanges.column.ofSecond", "coChanges.help.ofSecond")}
              {!inPeriod && header("coChanges.column.lift", "coChanges.help.lift")}
              {header("coChanges.column.between", "coChanges.help.between")}
              {asides && header("coChanges.column.setAside", "coChanges.help.setAside")}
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

/** The files of a repository's current revision that keep changing together. An observation, never a verdict. */
export default function RepositoryCoChanges() {
  return (
    <RepositoryFrame>
      {(repository: RepositoryResponse) => (
        <Stack gap="md">
          <IndexStateNotice repository={repository} />
          {repository.currentRevision && (
            <CoChanges key={repository.id} repositoryId={repository.id} revisionId={repository.currentRevision.id} />
          )}
        </Stack>
      )}
    </RepositoryFrame>
  );
}
