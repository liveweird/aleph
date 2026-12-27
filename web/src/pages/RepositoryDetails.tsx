import { useTranslation } from "react-i18next";
import { Navigate, useParams } from "react-router-dom";
import { Paper, Stack, Text } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { getRepository } from "../api/repositories";
import { ApiError } from "../api/http";
import EditPageLoadState from "../components/EditPageLoadState";
import FolderPath from "../components/FolderPath";
import PageHeader from "../components/PageHeader";
import { formatDateTime } from "../utils/dateTime";
import { FORM_MAX_WIDTH } from "../utils/layout";
import { loadErrorMessage } from "../utils/saveError";

/** One repository, as far as the API knows it: its name, its folder and when it was added. */
export default function RepositoryDetails() {
  const { t, i18n } = useTranslation();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const idIsValid = Number.isInteger(id) && id >= 0;

  const { data, isLoading, error } = useQuery({
    queryKey: ["repositories", "one", id],
    queryFn: () => getRepository(id),
    enabled: idIsValid,
  });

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

  return (
    <Stack gap="md">
      <PageHeader title={data.name} backTo={back} />
      <Paper withBorder p="xl" maw={FORM_MAX_WIDTH}>
        <Stack component="dl" gap="md" m={0}>
          <div>
            <Text component="dt" size="xs" c="dimmed" fw={600}>
              {t("repositories.folder")}
            </Text>
            <Text component="dd" size="sm" m={0}>
              <FolderPath location={data.location} />
            </Text>
          </div>
          <div>
            <Text component="dt" size="xs" c="dimmed" fw={600}>
              {t("repositories.added")}
            </Text>
            <Text component="dd" size="sm" m={0}>
              {formatDateTime(data.createdAt, i18n.resolvedLanguage)}
            </Text>
          </div>
        </Stack>
      </Paper>
    </Stack>
  );
}
