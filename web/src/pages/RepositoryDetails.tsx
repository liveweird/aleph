import { Alert, Button, Paper, Stack } from "@mantine/core";
import { IconExternalLink, IconTopologyStar3 } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import { isOpenJob } from "../api/indexJobs";
import type { RepositoryResponse } from "../api/repositories";
import { isAdmin } from "../api/session";
import Facts from "../components/Facts";
import FolderPath from "../components/FolderPath";
import IndexJobs from "../components/IndexJobs";
import IndexStateNotice from "../components/IndexStateNotice";
import LoadingBlock from "../components/LoadingBlock";
import RepositoryFrame from "../components/RepositoryFrame";
import RevisionOverview from "../components/RevisionOverview";
import SourceControlFact from "../components/SourceControlFact";
import SourceControlModal from "../components/SourceControlModal";
import { usePeriod } from "../hooks/usePeriod";
import { useRevision } from "../hooks/useRevision";
import { useSourceControl } from "../hooks/useSourceControl";
import { formatDateTime } from "../utils/dateTime";
import { CONTENT_MAX_WIDTH } from "../utils/layout";
import { loadErrorMessage } from "../utils/saveError";

function Overview({ repository }: { repository: RepositoryResponse }) {
  const { t, i18n } = useTranslation();
  const revision = useRevision(repository.currentRevision?.id);

  return (
    <Stack gap="md" maw={CONTENT_MAX_WIDTH}>
      <Paper withBorder p="md">
        <Facts
          cols={{ base: 1, sm: 2 }}
          items={[
            { label: t("repositories.folder"), value: <FolderPath location={repository.location} /> },
            { label: t("repositories.added"), value: formatDateTime(repository.createdAt, i18n.resolvedLanguage) },
            { label: t("repositories.source.title"), value: <SourceControlFact control={repository.sourceControl} /> },
          ]}
        />
      </Paper>
      <IndexStateNotice repository={repository} />
      {revision.isError && (
        <Alert color="red" variant="light" title={t("indexing.overview.loadFailed")}>
          {loadErrorMessage(revision.error, t)}
        </Alert>
      )}
      {revision.isLoading && <LoadingBlock />}
      {revision.data && <RevisionOverview revision={revision.data} />}
      <IndexJobs repositoryId={repository.id} admin={isAdmin()} open={isOpenJob(repository.latestJob)} />
    </Stack>
  );
}

/** One repository: the commit that was read, how far the reading got, what it found, and the index jobs. */
export default function RepositoryDetails() {
  const { t } = useTranslation();
  const source = useSourceControl();
  const { keep } = usePeriod();

  return (
    <>
      <RepositoryFrame
        actions={(repository) => {
          // The graph is what a reader comes for, once there is something to draw.
          const graph = repository.currentRevision && (
            <Button
              component={RouterLink}
              to={keep(`/repositories/${repository.id}/graph`)}
              leftSection={<IconTopologyStar3 size={16} />}
            >
              {t("repositories.openGraph")}
            </Button>
          );
          if (!isAdmin()) return graph;
          return (
            <>
              <Button variant="default" leftSection={<IconExternalLink size={16} />} onClick={() => source.request(repository)}>
                {t("repositories.source.title")}
              </Button>
              {graph}
            </>
          );
        }}
      >
        {(repository) => <Overview key={repository.id} repository={repository} />}
      </RepositoryFrame>
      {isAdmin() && <SourceControlModal source={source} />}
    </>
  );
}
