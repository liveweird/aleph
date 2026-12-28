import type { ReactNode } from "react";
import { Alert, Button, Stack } from "@mantine/core";
import { IconRefresh } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Navigate, useParams } from "react-router-dom";
import { ApiError } from "../api/http";
import { isOpenJob } from "../api/indexJobs";
import type { RepositoryResponse } from "../api/repositories";
import { isAdmin } from "../api/session";
import { useIndexNow } from "../hooks/useIndexNow";
import { useRepository } from "../hooks/useRepository";
import { SourceScope } from "../hooks/useSourceScope";
import { loadErrorMessage } from "../utils/saveError";
import { sourceOf } from "../utils/sourceLinks";
import EditPageLoadState from "./EditPageLoadState";
import PageHeader from "./PageHeader";
import RepositoryNav from "./RepositoryNav";

/** The window below the app's header, inside the main area's padding: what a `fill` page reaches down to. */
const WINDOW_HEIGHT = "calc(100dvh - var(--app-shell-header-height, 0px) - 2 * var(--app-shell-padding, 0px))";

/**
 * What every page of one repository starts with: the id in the address, the repository, its name, its pages and an
 * administrator's "Index now", and where the source of its current revision is shown. With `fill` the page is at least as tall as the window, for a child that takes the rest.
 */
export default function RepositoryFrame({
  actions,
  fill = false,
  children,
}: {
  /** A page's own actions, after "Index now": the last is its primary one. */
  actions?: (repository: RepositoryResponse) => ReactNode;
  fill?: boolean;
  children: (repository: RepositoryResponse) => ReactNode;
}) {
  const { t } = useTranslation();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const idIsValid = Number.isInteger(id) && id >= 0;
  const { data, isLoading, error } = useRepository(id, idIsValid);
  const indexNow = useIndexNow();

  if (!idIsValid) return <Navigate to="/repositories" replace />;

  const back = { to: "/repositories", label: t("repositories.backToList") };
  const gone = error instanceof ApiError && error.status === 404;

  if (!data || gone) {
    return (
      <Stack gap="md">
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
  return (
    <Stack gap="md" mih={fill ? WINDOW_HEIGHT : undefined}>
      <PageHeader
        title={data.name}
        backTo={back}
        actions={
          (isAdmin() || own) && (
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
          )
        }
        toolbar={<RepositoryNav repositoryId={data.id} />}
      />
      {indexNow.error && (
        <Alert color="red" variant="light">
          {indexNow.error}
        </Alert>
      )}
      {/* Every view below reads the current revision, so that is the commit its places are linked at. */}
      <SourceScope.Provider value={{ source: sourceOf(data.sourceControl), commit: data.currentRevision?.commit.id }}>
        {children(data)}
      </SourceScope.Provider>
    </Stack>
  );
}
