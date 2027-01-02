import { IconDatabase } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import EmptyState from "./EmptyState";

/** Why there is no table to draw, and what finds one. */
export default function NoTables({ plugins, tests }: { plugins: string[]; tests: boolean }) {
  const { t } = useTranslation();
  const sentences = [
    t("tables.empty.none"),
    t("tables.empty.plugins", { list: plugins.join(", ") }),
    t("tables.empty.migration"),
    ...(tests ? [] : [t("tables.empty.tests")]),
  ];
  return <EmptyState icon={IconDatabase} label={sentences.join(" ")} />;
}
