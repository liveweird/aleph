import { Alert, Select, Stack, Table, Text } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { useQuery } from "@tanstack/react-query";
import { IconFiles } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { listRevisionFiles, type FileStatus, type RevisionFile } from "../api/revisions";
import type { RepositoryResponse } from "../api/repositories";
import ClearableTextInput from "../components/ClearableTextInput";
import DataTable from "../components/DataTable";
import ElementPanel from "../components/ElementPanel";
import EmptyState from "../components/EmptyState";
import FilterPanel from "../components/FilterPanel";
import IndexStateNotice from "../components/IndexStateNotice";
import PaginationBar from "../components/PaginationBar";
import RepositoryFrame from "../components/RepositoryFrame";
import SortHeader from "../components/SortHeader";
import SourcePlace from "../components/SourcePlace";
import TableLoadingRow from "../components/TableLoadingRow";
import { useElementSelection } from "../hooks/useElementSelection";
import { usePagedSort } from "../hooks/usePagedSort";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { isString, useStoredState } from "../hooks/useStoredState";
import { formatBytes, formatCount } from "../utils/format";
import { FILE_STATUS_LABELS, fileStatusLabel, SETTINGS_PLUGIN, SKIP_REASON_LABELS } from "../utils/indexLabels";
import { loadErrorMessage } from "../utils/saveError";

const SETTINGS_KEY = "files";
const STATUSES = Object.keys(FILE_STATUS_LABELS) as FileStatus[];
const isStatus = (value: unknown): boolean => value === "" || STATUSES.includes(value as FileStatus);
const SORT_FIELDS = ["path"] as const;

function Status({ file }: { file: RevisionFile }) {
  const { t, i18n } = useTranslation();
  const settings = file.plugin === SETTINGS_PLUGIN;
  return (
    <>
      <Text size="sm">{t(fileStatusLabel(file.status, settings))}</Text>
      {file.skipReason && (
        <Text size="xs" c="dimmed">
          {t(SKIP_REASON_LABELS[file.skipReason])}
        </Text>
      )}
      {file.syntaxErrors !== undefined && file.syntaxErrors > 0 && (
        <Text size="xs" c="dimmed">
          {t(settings ? "indexing.files.settingsNotTaken" : "indexing.files.errorPlaces", {
            value: formatCount(file.syntaxErrors, i18n.resolvedLanguage),
          })}
        </Text>
      )}
      {/* Where the reading of a settings file stopped, what is left cannot be counted. */}
      {settings && file.status === "SYNTAX_ERRORS" && !file.syntaxErrors && (
        <Text size="xs" c="dimmed">
          {t("indexing.files.settingsNotCounted")}
        </Text>
      )}
      {/* A skipped file was not read at all, and its reason says that already. */}
      {file.status !== "SKIPPED" && !file.referencesRead && (
        <Text size="xs" c="dimmed">
          {t("indexing.files.noReferences")}
        </Text>
      )}
    </>
  );
}

function Files({ repositoryId, revisionId }: { repositoryId: number; revisionId: number }) {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useStoredState(`${SETTINGS_KEY}.filter.path`, "", isString);
  const [status, setStatus] = useStoredState<FileStatus | "">(`${SETTINGS_KEY}.filter.status`, "", isStatus);
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const selection = useElementSelection(revisionId);
  const { page, setPage, pageSize, setPageSize, sortField, sortDir, sortParam, toggleSort } = usePagedSort<"path">(
    "path",
    [debouncedSearch, status, revisionId, repositoryId],
    { key: SETTINGS_KEY, sortFields: SORT_FIELDS },
  );

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["files", revisionId, page, pageSize, sortParam, debouncedSearch, status],
    queryFn: () =>
      listRevisionFiles(revisionId, {
        page,
        pageSize,
        sort: sortParam,
        q: debouncedSearch || undefined,
        status: status || undefined,
      }),
    // Never across revisions: another one numbers its elements anew, so an old row would open the wrong element.
    placeholderData: (previous, query) => (query?.queryKey[1] === revisionId ? previous : undefined),
  });
  useRevisionGone(error);

  // What was not read is said as that, not as nothing.
  const notRead = (
    <Text size="sm" c="dimmed" style={{ whiteSpace: "nowrap" }}>
      {t("indexing.files.notRead")}
    </Text>
  );

  const renderRow = (file: RevisionFile) => {
    const { elementId } = file;
    return (
      <Table.Tr key={file.path}>
        <Table.Td style={{ minWidth: 240 }}>
          <SourcePlace
            path={file.path}
            elementId={elementId}
            onOpen={selection.open}
            // A submodule is another repository at this path, not a file of this one.
            linked={file.skipReason !== "SUBMODULE"}
          />
        </Table.Td>
        <Table.Td>
          <Status file={file} />
        </Table.Td>
        <Table.Td ta="right">{file.lines === undefined ? notRead : formatCount(file.lines, i18n.resolvedLanguage)}</Table.Td>
        <Table.Td ta="right" style={{ whiteSpace: "nowrap" }}>
          {file.bytes === undefined ? notRead : formatBytes(file.bytes, i18n.resolvedLanguage)}
        </Table.Td>
        <Table.Td>{file.plugin ?? "—"}</Table.Td>
      </Table.Tr>
    );
  };

  const renderBody = () => {
    if (isLoading && !data) return <TableLoadingRow colSpan={5} />;
    if (data && data.items.length > 0) return data.items.map(renderRow);
    if (isError) return null;
    return (
      <Table.Tr>
        <Table.Td colSpan={5}>
          <EmptyState icon={IconFiles} label={t(search || status ? "indexing.files.noMatch" : "indexing.files.none")} />
        </Table.Td>
      </Table.Tr>
    );
  };

  return (
    <Stack gap="md">
      <Text size="sm" c="dimmed">
        {t("indexing.files.listed")}
      </Text>
      <FilterPanel activeFilterCount={(search.trim() ? 1 : 0) + (status ? 1 : 0)} storageKey={SETTINGS_KEY}>
        <ClearableTextInput
          label={t("indexing.files.path")}
          value={search}
          onChange={setSearch}
          clearLabel={t("indexing.files.clearPath")}
        />
        <Select
          label={t("indexing.files.status")}
          value={status}
          onChange={(value) => setStatus(value as FileStatus | "")}
          allowDeselect={false}
          data={[
            { value: "", label: t("common.state.any") },
            ...STATUSES.map((value) => ({ value, label: t(FILE_STATUS_LABELS[value]) })),
          ]}
        />
      </FilterPanel>
      {selection.stale && (
        <Alert color="gray" variant="light">
          {t("elements.reindexed")}
        </Alert>
      )}
      {isError && (
        <Alert color="red" variant="light" title={t("indexing.files.loadFailed")}>
          {loadErrorMessage(error, t)}
        </Alert>
      )}
      <Table.ScrollContainer minWidth={720}>
        <DataTable label={t("indexing.nav.files")}>
          <Table.Thead>
            <Table.Tr>
              <SortHeader
                field="path"
                label={t("indexing.files.path")}
                activeField={sortField}
                activeDir={sortDir}
                onToggle={toggleSort}
              />
              <Table.Th>{t("indexing.files.status")}</Table.Th>
              <Table.Th ta="right">{t("indexing.files.lines")}</Table.Th>
              <Table.Th ta="right">{t("indexing.files.size")}</Table.Th>
              <Table.Th>{t("indexing.files.language")}</Table.Th>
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

/** The files of a repository's current revision, read or not. */
export default function RepositoryFiles() {
  return (
    <RepositoryFrame>
      {(repository: RepositoryResponse) => (
        <Stack gap="md">
          <IndexStateNotice repository={repository} />
          {repository.currentRevision && (
            <Files key={repository.id} repositoryId={repository.id} revisionId={repository.currentRevision.id} />
          )}
        </Stack>
      )}
    </RepositoryFrame>
  );
}
