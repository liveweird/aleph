import { Alert, Progress, Stack, Text } from "@mantine/core";
import { Trans, useTranslation } from "react-i18next";
import { readingPass, type IndexJob } from "../api/indexJobs";
import type { RepositoryResponse } from "../api/repositories";
import { isAdmin } from "../api/session";
import { formatDateTime } from "../utils/dateTime";
import { formatCount } from "../utils/format";
import { JOB_ERROR_LABELS } from "../utils/indexLabels";
import CommitRef from "./CommitRef";
import JobErrorDetail from "./JobErrorDetail";

/** The last phase counts commits. It has no total while the commits to store are being looked for. */
function ReadingHistory({ job }: { job: IndexJob }) {
  const { t, i18n } = useTranslation();
  const { commitsDone = 0, commitsTotal } = job;
  return (
    <>
      <Text size="sm">{t("indexing.state.history")}</Text>
      {commitsTotal !== undefined && commitsTotal > 0 && (
        <>
          <Text size="sm">
            {t("indexing.state.commitsOf", {
              done: formatCount(commitsDone, i18n.resolvedLanguage),
              total: formatCount(commitsTotal, i18n.resolvedLanguage),
            })}
          </Text>
          <Progress value={(100 * commitsDone) / commitsTotal} aria-label={t("indexing.state.commitProgress")} />
        </>
      )}
    </>
  );
}

/**
 * How far a running job is. There is no total until the files have been listed, and then no bar either. The files are
 * read twice, and the count and the bar are those of the pass named above them.
 */
function Running({ job }: { job: IndexJob }) {
  const { t, i18n } = useTranslation();
  const done = formatCount(job.filesDone, i18n.resolvedLanguage);
  if (job.phase === "LISTING") return <Text size="sm">{t("indexing.state.listing")}</Text>;
  if (job.phase === "HISTORY") return <ReadingHistory job={job} />;
  const pass = readingPass(job);
  const step = pass && (
    <Text size="sm">{t(pass === 1 ? "indexing.state.stepDeclarations" : "indexing.state.stepReferences")}</Text>
  );
  if (job.filesTotal === undefined) {
    return (
      <>
        {step}
        <Text size="sm">{t("indexing.state.read", { done })}</Text>
      </>
    );
  }
  return (
    <>
      {step}
      <Text size="sm">
        {t("indexing.state.readOf", { done, total: formatCount(job.filesTotal, i18n.resolvedLanguage) })}
      </Text>
      {job.filesTotal > 0 && (
        <Progress value={(100 * job.filesDone) / job.filesTotal} aria-label={t("indexing.state.progress")} />
      )}
    </>
  );
}

/**
 * A notice's title, the only part a screen reader is told of on its own: the progress under it changes at each poll, and
 * in an alert every change would interrupt.
 */
function Announced({ title }: { title: string }) {
  return <span role="status">{title}</span>;
}

/**
 * What the reader has to know before the numbers: that there are none yet, that a new index is on its way or did not
 * arrive, and which commit what is shown comes from. Nothing when the latest job succeeded.
 */
export default function IndexStateNotice({ repository }: { repository: RepositoryResponse }) {
  const { t, i18n } = useTranslation();
  const { currentRevision: revision, latestJob: job } = repository;

  if (!revision && (!job || job.status === "SUCCEEDED")) {
    return (
      <Alert role="group" color="gray" variant="light" title={<Announced title={t("indexing.state.neverTitle")} />}>
        {t("indexing.state.never")} {t(isAdmin() ? "indexing.state.neverAdmin" : "indexing.state.neverUser")}
      </Alert>
    );
  }
  if (!job || job.status === "SUCCEEDED") return null;

  const shown = revision ? (
    <Trans
      t={t}
      i18nKey="indexing.state.older"
      values={{ date: formatDateTime(revision.indexedAt, i18n.resolvedLanguage) }}
      components={{ commit: <CommitRef commit={revision.commit.id} /> }}
    />
  ) : (
    t("indexing.state.noResults")
  );

  const title = {
    PENDING: t("indexing.state.pendingTitle"),
    RUNNING: t("indexing.state.runningTitle"),
    FAILED: t("indexing.state.failedTitle"),
    CANCELLED: t("indexing.state.cancelledTitle"),
  }[job.status];

  return (
    <Alert
      role="group"
      color={job.status === "FAILED" ? "red" : "gray"}
      variant="light"
      title={<Announced title={title} />}
    >
      <Stack gap="xs">
        {job.status === "PENDING" && (
          <Text size="sm">
            {t("indexing.state.pending", { date: formatDateTime(job.requestedAt, i18n.resolvedLanguage) })}
          </Text>
        )}
        {job.status === "PENDING" && job.attempt > 0 && (
          <Text size="sm">{t("indexing.state.retry", { attempt: job.attempt, max: job.maxAttempts })}</Text>
        )}
        {job.status === "RUNNING" && <Running job={job} />}
        {job.status === "RUNNING" && job.cancelRequestedAt !== undefined && (
          <Text size="sm">{t("indexing.state.cancelRequested")}</Text>
        )}
        {job.status === "FAILED" && job.errorCode && <Text size="sm">{t(JOB_ERROR_LABELS[job.errorCode])}</Text>}
        {job.status === "FAILED" && job.errorDetail && (
          <Text size="sm">
            <JobErrorDetail code={job.errorCode} detail={job.errorDetail} />
          </Text>
        )}
        <Text size="sm">{shown}</Text>
      </Stack>
    </Alert>
  );
}
