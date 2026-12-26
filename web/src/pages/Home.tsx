import { Stack } from "@mantine/core";
import { IconFolderSearch } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import EmptyState from "../components/EmptyState";
import PageHeader from "../components/PageHeader";

/** The landing page. There is nothing to show until analysis exists, and it says so. */
export default function Home() {
  const { t } = useTranslation();
  return (
    <Stack gap="md">
      <PageHeader title={t("home.title")} description={t("home.unavailable")} />
      <EmptyState icon={IconFolderSearch} label={t("home.empty")} />
    </Stack>
  );
}
