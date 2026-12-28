import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Anchor, Button, Menu, Stack, Table, Text } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconExternalLink, IconFolders, IconPencil, IconPlus, IconRefresh, IconTrash } from "@tabler/icons-react";
import type { ParseKeys } from "i18next";
import {
  deleteRepository,
  listRepositories,
  listRepositoryCandidates,
  type RepositoryResponse,
} from "../api/repositories";
import { ApiError } from "../api/http";
import { isOpenJob, pollWhile } from "../api/indexJobs";
import { isAdmin } from "../api/session";
import AddRepositoryModal from "../components/AddRepositoryModal";
import ClearableTextInput from "../components/ClearableTextInput";
import ConfirmDeleteModal from "../components/ConfirmDeleteModal";
import DataTable from "../components/DataTable";
import EmptyState from "../components/EmptyState";
import FilterPanel from "../components/FilterPanel";
import FolderPath from "../components/FolderPath";
import JobStateBadge from "../components/JobStateBadge";
import PageHeader from "../components/PageHeader";
import PaginationBar from "../components/PaginationBar";
import RenameRepositoryModal from "../components/RenameRepositoryModal";
import RowActionsMenu from "../components/RowActionsMenu";
import SortHeader from "../components/SortHeader";
import SourceControlModal from "../components/SourceControlModal";
import TableLoadingRow from "../components/TableLoadingRow";
import { useDeleteConfirm } from "../hooks/useDeleteConfirm";
import { useIndexNow } from "../hooks/useIndexNow";
import { usePagedSort } from "../hooks/usePagedSort";
import { useRenameRepository } from "../hooks/useRenameRepository";
import { useSourceControl } from "../hooks/useSourceControl";
import { isString, useStoredState } from "../hooks/useStoredState";
import { formatDateTime } from "../utils/dateTime";
import { loadErrorMessage, saveErrorMessage } from "../utils/saveError";

// `id` is the order in which repositories were added.
const SORT_FIELDS = ["name", "id"] as const;
type SortField = (typeof SORT_FIELDS)[number];

const SETTINGS_KEY = "repositories";

export default function Repositories() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const admin = isAdmin();
  const [search, setSearch] = useStoredState(`${SETTINGS_KEY}.filter.name`, "", isString);
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const [adding, setAdding] = useState(false);
  const columnCount = admin ? 5 : 4;
  const indexNow = useIndexNow();

  const { page, setPage, pageSize, setPageSize, sortField, sortDir, sortParam, toggleSort } =
    usePagedSort<SortField>("name", [debouncedSearch], { key: SETTINGS_KEY, sortFields: SORT_FIELDS });

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["repositories", page, pageSize, sortParam, debouncedSearch],
    queryFn: () => listRepositories({ page, pageSize, sort: sortParam, q: debouncedSearch || undefined }),
    placeholderData: keepPreviousData,
    refetchInterval: (query) => {
      const jobs = query.state.data?.items.map((row) => row.latestJob) ?? [];
      return pollWhile(jobs.some(isOpenJob), ...jobs);
    },
  });

  // With nothing added yet, what an administrator is told depends on what the worker has found.
  const nothingAdded = data?.total === 0 && !debouncedSearch;
  const candidates = useQuery({
    queryKey: ["repository-candidates"],
    queryFn: listRepositoryCandidates,
    enabled: admin && nothingAdded,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["repositories"] });

  const rename = useRenameRepository();
  const source = useSourceControl();

  const deleteConfirm = useDeleteConfirm<RepositoryResponse>({
    mutationFn: async (row) => {
      try {
        await deleteRepository(row.id);
      } catch (err) {
        // The list behind the dialog still shows what is gone.
        if (err instanceof ApiError && err.status === 404) await refresh();
        throw err;
      }
    },
    onSuccess: () => {
      // The last row of a later page leaves that page empty.
      if (page > 1 && data?.items.length === 1) setPage(page - 1);
      // The folder can be added again.
      void queryClient.invalidateQueries({ queryKey: ["repository-candidates"] });
      return refresh();
    },
    successMessage: t("repositories.toast.removed"),
  });

  const emptyKey = (): ParseKeys => {
    if (debouncedSearch) return "repositories.noMatch";
    if (!admin) return "repositories.noneForUser";
    const found = candidates.data?.items;
    if (!found) return "repositories.none";
    if (found.length === 0) return "repositories.nothingFound";
    return found.some((item) => item.status === "OK") ? "repositories.noneYet" : "repositories.onlyRefused";
  };

  const renderRow = (repository: RepositoryResponse) => (
    <Table.Tr key={repository.id}>
      <Table.Td style={{ overflowWrap: "anywhere" }}>
        <Anchor component={RouterLink} to={`/repositories/${repository.id}`} size="sm" fw={500}>
          <bdi>{repository.name}</bdi>
        </Anchor>
      </Table.Td>
      <Table.Td>
        <FolderPath location={repository.location} />
      </Table.Td>
      <Table.Td style={{ whiteSpace: "nowrap" }}>
        {repository.currentRevision ? (
          <Text size="sm">{formatDateTime(repository.currentRevision.indexedAt, i18n.resolvedLanguage)}</Text>
        ) : (
          <Text size="sm" c="dimmed">
            {t("indexing.list.notIndexed")}
          </Text>
        )}
        {/* A job that succeeded is said by the date; anything else is news. */}
        {repository.latestJob && repository.latestJob.status !== "SUCCEEDED" && (
          <JobStateBadge status={repository.latestJob.status} />
        )}
      </Table.Td>
      <Table.Td style={{ whiteSpace: "nowrap" }}>
        <Text size="sm">{formatDateTime(repository.createdAt, i18n.resolvedLanguage)}</Text>
      </Table.Td>
      {admin && (
        <Table.Td style={{ width: 1 }} ta="right">
          <RowActionsMenu label={t("common.table.operationsAria", { name: repository.name })}>
            <Menu.Item
              leftSection={<IconPencil size={14} />}
              onClick={() => rename.request(repository)}
              aria-label={t("repositories.renameAria", { name: repository.name })}
            >
              {t("repositories.rename")}
            </Menu.Item>
            <Menu.Item
              leftSection={<IconExternalLink size={14} />}
              onClick={() => source.request(repository)}
              aria-label={t("repositories.source.rowAria", { name: repository.name })}
            >
              {t("repositories.source.title")}
            </Menu.Item>
            <Menu.Item
              leftSection={<IconRefresh size={14} />}
              disabled={isOpenJob(repository.latestJob) || indexNow.pendingId === repository.id}
              onClick={() => void indexNow.request(repository.id)}
              aria-label={t("indexing.indexNowAria", { name: repository.name })}
            >
              {t("indexing.indexNow")}
            </Menu.Item>
            <Menu.Divider />
            <Menu.Item
              color="red"
              leftSection={<IconTrash size={14} />}
              onClick={() => deleteConfirm.requestDelete(repository)}
              aria-label={t("repositories.removeAria", { name: repository.name })}
            >
              {t("repositories.remove")}
            </Menu.Item>
          </RowActionsMenu>
        </Table.Td>
      )}
    </Table.Tr>
  );

  const renderBody = () => {
    if (isLoading && !data) return <TableLoadingRow colSpan={columnCount} />;
    if (data && data.items.length > 0) return data.items.map(renderRow);
    // The alert above already says why there is nothing to list.
    if (isError) return null;
    return (
      <Table.Tr>
        <Table.Td colSpan={columnCount}>
          <EmptyState icon={IconFolders} label={t(emptyKey())} />
        </Table.Td>
      </Table.Tr>
    );
  };

  return (
    <Stack gap="md">
      <PageHeader
        title={t("repositories.title")}
        actions={
          admin && (
            <Button leftSection={<IconPlus size={16} />} onClick={() => setAdding(true)}>
              {t("repositories.addTitle")}
            </Button>
          )
        }
      />

      <FilterPanel activeFilterCount={search.trim() ? 1 : 0} storageKey={SETTINGS_KEY}>
        <ClearableTextInput
          label={t("common.field.name")}
          value={search}
          onChange={setSearch}
          clearLabel={t("common.filter.clearName")}
        />
      </FilterPanel>

      {isError && (
        <Alert color="red" variant="light" title={t("repositories.loadFailed")}>
          {loadErrorMessage(error, t)}
        </Alert>
      )}

      {indexNow.error && (
        <Alert color="red" variant="light">
          {indexNow.error}
        </Alert>
      )}

      <Table.ScrollContainer minWidth={700}>
        <DataTable label={t("repositories.title")}>
          <Table.Thead>
            <Table.Tr>
              <SortHeader
                field="name"
                label={t("common.field.name")}
                activeField={sortField}
                activeDir={sortDir}
                onToggle={toggleSort}
              />
              <Table.Th>{t("repositories.folder")}</Table.Th>
              <Table.Th>{t("indexing.list.column")}</Table.Th>
              <SortHeader
                field="id"
                label={t("repositories.added")}
                activeField={sortField}
                activeDir={sortDir}
                onToggle={toggleSort}
              />
              {admin && <Table.Th aria-label={t("common.table.operations")} style={{ width: 1 }} />}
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

      {admin && (
        <>
          <AddRepositoryModal opened={adding} onClose={() => setAdding(false)} />
          <RenameRepositoryModal rename={rename} />
          <SourceControlModal source={source} />
          <ConfirmDeleteModal
            confirm={deleteConfirm}
            title={t("repositories.removeTitle")}
            errorTitle={t("repositories.removeFailed")}
            confirmLabel={t("repositories.remove")}
            errorMessage={(err) =>
              saveErrorMessage(err, t, {
                notFound: "repositories.gone",
                failedStatus: "common.error.actionFailedStatus",
                failed: "common.error.actionFailed",
              })
            }
            body={(target) => t("repositories.removeBody", { name: target.name })}
          />
        </>
      )}
    </Stack>
  );
}
