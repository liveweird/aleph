import { Button, Stack } from "@mantine/core";
import { IconFolderSearch, IconFolders } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import { isAdmin } from "../api/session";
import EmptyState from "../components/EmptyState";
import PageHeader from "../components/PageHeader";

/** The landing page. There is nothing to show until analysis exists, and it says so. */
export default function Home() {
  const { t } = useTranslation();
  return (
    <Stack gap="md">
      <PageHeader
        title={t("home.title")}
        description={t("home.unavailable")}
        actions={
          isAdmin() && (
            <Button component={RouterLink} to="/repositories" leftSection={<IconFolders size={16} />}>
              {t("home.manageRepositories")}
            </Button>
          )
        }
      />
      <EmptyState icon={IconFolderSearch} label={t("home.empty")} />
    </Stack>
  );
}
