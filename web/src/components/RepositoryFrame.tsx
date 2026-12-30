import type { ReactNode } from "react";
import { Alert, Anchor, Button, Group, Stack } from "@mantine/core";
import { IconRefresh } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink, Navigate, useParams } from "react-router-dom";
import { ApiError } from "../api/http";
import { isOpenJob } from "../api/indexJobs";
import type { RepositoryResponse } from "../api/repositories";
import { isAdmin } from "../api/session";
import { ElementPages } from "../hooks/useElementPage";
import { useIndexNow } from "../hooks/useIndexNow";
import { PeriodAddress, usePeriod } from "../hooks/usePeriod";
import { useRepository } from "../hooks/useRepository";
import { useRevision } from "../hooks/useRevision";
import { SourceScope } from "../hooks/useSourceScope";
import { elementPagePath } from "../utils/elementAddress";
import { loadErrorMessage } from "../utils/saveError";
import { sourceOf } from "../utils/sourceLinks";
import EditPageLoadState from "./EditPageLoadState";
import PageHeader from "./PageHeader";
import PeriodControl from "./PeriodControl";
import PeriodLine from "./PeriodLine";
import RepositoryNav from "./RepositoryNav";

/** The window below the app's header, inside the main area's padding: what a `fill` page reaches down to. */
const WINDOW_HEIGHT = "calc(100dvh - var(--app-shell-header-height, 0px) - 2 * var(--app-shell-padding, 0px))";

/**
 * What every page of one repository starts with: the id in the address, the repository, its name, its pages and an
 * administrator's "Index now", the period of history that is counted, and where the source of its current revision is
 * shown. With `fill` the page is at least as tall as the window, for a child that takes the rest.
 */
export default function RepositoryFrame({
  actions,
  fill = false,
  titled = true,
  children,
}: {
  /** A page's own actions, after "Index now": the last is its primary one. */
  actions?: (repository: RepositoryResponse) => ReactNode;
  fill?: boolean;
  /** False for a page about one thing in the repository, which has that thing's name for its heading. */
  titled?: boolean;
  children: (repository: RepositoryResponse) => ReactNode;
}) {
  const { t } = useTranslation();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const idIsValid = Number.isInteger(id) && id >= 0;
  const { data, isLoading, error } = useRepository(id, idIsValid);
  const indexNow = useIndexNow();
  const facts = useRevision(data?.currentRevision?.id);
  // Unknown until the revision is here.
  const offered = facts.data && facts.data.history?.state === "COMPLETE";
  const { keep } = usePeriod();

  if (!idIsValid) return <Navigate to="/repositories" replace />;

  const back = { to: "/repositories", label: t("repositories.backToList") };
  const gone = error instanceof ApiError && error.status === 404;

  if (!data || gone) {
    return (
      <Stack gap="md">
        <PeriodAddress offered={offered} />
        <PageHeader title={t("repositories.detailsTitle")} />
        <EditPageLoadState
          isLoading={isLoading}
          message={gone ? t("repositories.gone") : loadErrorMessage(error, t)}
          backTo={back.to}
          backLabel={back.label}
        />
      </Stack>
    );
  }

  const own = actions?.(data);
  const revisionId = data.currentRevision?.id;
  const pageOf =
    revisionId === undefined
      ? undefined
      : (elementId: number) => keep(elementPagePath(data.id, revisionId, elementId));
  // Without a complete history the server takes no notice of a period, so none is offered or said.
  const commitTime = offered ? data.currentRevision?.commit.time : undefined;
  const pages = (
    <Stack gap="xs">
      <Group justify="space-between" wrap="wrap" gap="xs">
        <RepositoryNav repositoryId={data.id} />
        {commitTime !== undefined && <PeriodControl commitTime={commitTime} />}
      </Group>
      {commitTime !== undefined && <PeriodLine commitTime={commitTime} />}
    </Stack>
  );
  const buttons = (isAdmin() || own) && (
    <>
      {isAdmin() && (
        <Button
          // Where there are results to read, reading them comes first.
          variant={data.currentRevision ? "default" : "filled"}
          leftSection={<IconRefresh size={16} />}
          loading={indexNow.pendingId === data.id}
          // A repository has one open job at most, so asking again would change nothing.
          disabled={isOpenJob(data.latestJob)}
          onClick={() => void indexNow.request(data.id)}
        >
          {t("indexing.indexNow")}
        </Button>
      )}
      {own}
    </>
  );
  return (
    <Stack gap="md" mih={fill ? WINDOW_HEIGHT : undefined}>
      {/* First, so that it moves before the views below do. */}
      <PeriodAddress offered={offered} />
      {titled ? (
        <PageHeader title={data.name} backTo={back} actions={buttons} toolbar={pages} />
      ) : (
        <Stack gap="sm">
          <Group justify="space-between" wrap="wrap" gap="sm">
            <Anchor component={RouterLink} to={keep(`/repositories/${data.id}`)} fw={600} style={{ overflowWrap: "anywhere" }}>
              {data.name}
            </Anchor>
            {buttons}
          </Group>
          {pages}
        </Stack>
      )}
      {indexNow.error && (
        <Alert color="red" variant="light">
          {indexNow.error}
        </Alert>
      )}
      {/* Every view below reads the current revision, so that is what its names lead into and the commit its places are
          linked at. */}
      <SourceScope.Provider value={{ source: sourceOf(data.sourceControl), commit: data.currentRevision?.commit.id }}>
        <ElementPages.Provider value={pageOf}>{children(data)}</ElementPages.Provider>
      </SourceScope.Provider>
    </Stack>
  );
}
