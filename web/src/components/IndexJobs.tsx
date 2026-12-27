import { useEffect, useRef, useState } from "react";
import { Alert, Button, Group, Select, Stack, Table, Text, Title } from "@mantine/core";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconListDetails } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { ApiError } from "../api/http";
import {
  cancelIndexJob,
  INDEX_JOB_FINISHED,
  isOpenJob,
  listIndexJobs,
  pollWhile,
  readingPass,
  type IndexJob,
  type IndexJobStatus,
} from "../api/indexJobs";
import { usePagedSort } from "../hooks/usePagedSort";
import { formatDate, formatTime } from "../utils/dateTime";
import { formatCount } from "../utils/format";
import { JOB_ERROR_LABELS, JOB_STATUS_LABELS } from "../utils/indexLabels";
import { loadErrorMessage, saveErrorMessage } from "../utils/saveError";
import { showSuccessToast } from "../utils/toast";
import DataTable from "./DataTable";
import EmptyState from "./EmptyState";
import JobErrorDetail from "./JobErrorDetail";
import JobStateBadge from "./JobStateBadge";
import PaginationBar from "./PaginationBar";
import ScrollRegion from "./ScrollRegion";
import TableLoadingRow from "./TableLoadingRow";

const STATUSES = Object.keys(JOB_STATUS_LABELS) as IndexJobStatus[];

/** A moment in a narrow column: the day over the time, each kept whole. */
function When({ millis }: { millis: number | undefined }) {
  const { i18n } = useTranslation();
  if (millis === undefined) return "—";
  return (
    <time dateTime={new Date(millis).toISOString()} style={{ whiteSpace: "nowrap" }}>
      {formatDate(millis, i18n.resolvedLanguage)}
      <br />
      {formatTime(millis, i18n.resolvedLanguage)}
    </time>
  );
}

/**
 * The index jobs of one repository, newest first, with the administrator's Cancel. `open` says whether the repository
 * has an open job; the list is read again while it does (`pollWhile`).
 */
export default function IndexJobs({ repositoryId, admin, open }: { repositoryId: number; admin: boolean; open: boolean }) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<IndexJobStatus | "">("");
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const { page, setPage, pageSize, setPageSize } = usePagedSort("requestedAt", [status]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["index-jobs", repositoryId, page, pageSize, status],
    queryFn: () => listIndexJobs(repositoryId, { page, pageSize, sort: "-requestedAt", status: status || undefined }),
    placeholderData: keepPreviousData,
    refetchInterval: (query) => {
      const jobs = query.state.data?.items ?? [];
      return pollWhile(open || jobs.some(isOpenJob), ...jobs);
    },
  });

  // The interval stops with the repository's last open job, and the tick before may have read the list too early.
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current !== open) void refetch();
    wasOpen.current = open;
  }, [open, refetch]);
  // A job seen here first (someone else asked for it) is news to the rest of the page too.
  const listOpen = data?.items.some(isOpenJob) ?? false;
  const listWasOpen = useRef(listOpen);
  useEffect(() => {
    if (listWasOpen.current !== listOpen) void queryClient.invalidateQueries({ queryKey: ["repositories"] });
    listWasOpen.current = listOpen;
  }, [listOpen, queryClient]);

  async function cancel(job: IndexJob) {
    setActionError(null);
    setCancellingId(job.id);
    try {
      await cancelIndexJob(job.id);
      showSuccessToast(t("indexing.toast.cancelled"));
    } catch (err) {
      setActionError(
        err instanceof ApiError && err.type === INDEX_JOB_FINISHED
          ? t("indexing.jobs.alreadyEnded")
          : saveErrorMessage(err, t, {
              notFound: "indexing.jobs.gone",
              failedStatus: "common.error.actionFailedStatus",
              failed: "common.error.actionFailed",
            }),
      );
    } finally {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["index-jobs", repositoryId] }),
        queryClient.invalidateQueries({ queryKey: ["repositories"] }),
      ]);
      setCancellingId(null);
    }
  }

  const columnCount = admin ? 8 : 7;
  const files = (job: IndexJob) => {
    if (job.startedAt === undefined) return "—";
    const done = formatCount(job.filesDone, i18n.resolvedLanguage);
    if (job.filesTotal === undefined) return done;
    return t("indexing.jobs.filesOf", { done, total: formatCount(job.filesTotal, i18n.resolvedLanguage) });
  };

  const renderRow = (job: IndexJob) => (
    <Table.Tr key={job.id}>
      <Table.Td>
        <JobStateBadge status={job.status} />
        {job.status === "RUNNING" && job.cancelRequestedAt !== undefined && (
          <Text size="xs" c="dimmed">
            {t("indexing.jobs.cancelRequested")}
          </Text>
        )}
      </Table.Td>
      <Table.Td>
        <When millis={job.requestedAt} />
      </Table.Td>
      <Table.Td>
        <When millis={job.startedAt} />
      </Table.Td>
      <Table.Td>
        <When millis={job.finishedAt} />
      </Table.Td>
      <Table.Td>
        {files(job)}
        {job.status === "RUNNING" && job.phase === "HISTORY" && (
          <Text size="xs" c="dimmed">
            {t("indexing.jobs.history")}
          </Text>
        )}
        {readingPass(job) && (
          <Text size="xs" c="dimmed">
            {t("indexing.jobs.step", { step: readingPass(job) })}
          </Text>
        )}
      </Table.Td>
      <Table.Td style={{ whiteSpace: "nowrap" }}>
        {t("indexing.jobs.attemptOf", { attempt: job.attempt, max: job.maxAttempts })}
      </Table.Td>
      <Table.Td style={{ minWidth: 220 }}>
        {job.errorCode ? <Text size="sm">{t(JOB_ERROR_LABELS[job.errorCode])}</Text> : "—"}
        {job.errorDetail && (
          <Text size="xs" c="dimmed">
            <JobErrorDetail code={job.errorCode} detail={job.errorDetail} />
          </Text>
        )}
      </Table.Td>
      {admin && (
        <Table.Td style={{ width: 1 }} ta="right">
          {isOpenJob(job) && job.cancelRequestedAt === undefined && (
            <Button
              size="xs"
              variant="default"
              loading={cancellingId === job.id}
              onClick={() => void cancel(job)}
              aria-label={t("indexing.jobs.cancelAria", { id: job.id })}
            >
              {t("indexing.jobs.cancel")}
            </Button>
          )}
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
          <EmptyState icon={IconListDetails} label={t(status ? "indexing.jobs.noMatch" : "indexing.jobs.none")} />
        </Table.Td>
      </Table.Tr>
    );
  };

  return (
    <Stack gap="sm">
      <Group justify="space-between" align="flex-end" gap="sm">
        <Title order={3} size="h4">
          {t("indexing.jobs.title")}
        </Title>
        <Select
          label={t("indexing.jobs.statusFilter")}
          value={status}
          onChange={(value) => setStatus(value as IndexJobStatus | "")}
          allowDeselect={false}
          data={[
            { value: "", label: t("common.state.any") },
            ...STATUSES.map((value) => ({ value, label: t(JOB_STATUS_LABELS[value]) })),
          ]}
          w={200}
          size="xs"
        />
      </Group>
      {actionError && (
        <Alert color="red" variant="light">
          {actionError}
        </Alert>
      )}
      {isError && (
        <Alert color="red" variant="light" title={t("indexing.jobs.loadFailed")}>
          {loadErrorMessage(error, t)}
        </Alert>
      )}
      <ScrollRegion label={t("indexing.jobs.title")} minWidth={960}>
        <DataTable label={t("indexing.jobs.title")}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t("indexing.jobs.status")}</Table.Th>
              <Table.Th>{t("indexing.jobs.requested")}</Table.Th>
              <Table.Th>{t("indexing.jobs.started")}</Table.Th>
              <Table.Th>{t("indexing.jobs.finished")}</Table.Th>
              <Table.Th>{t("indexing.jobs.files")}</Table.Th>
              <Table.Th>{t("indexing.jobs.attempt")}</Table.Th>
              <Table.Th>{t("indexing.jobs.failure")}</Table.Th>
              {admin && <Table.Th aria-label={t("common.table.operations")} style={{ width: 1 }} />}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>{renderBody()}</Table.Tbody>
        </DataTable>
      </ScrollRegion>
      <PaginationBar
        total={data?.total ?? 0}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
    </Stack>
  );
}
