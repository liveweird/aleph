import { IconTerminal2 } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { QuerySectionState } from "../hooks/useQuerySection";
import ToolbarToggle from "./ToolbarToggle";

/** What opens and closes the section that asks with a query. */
export default function QueryToggle({ section }: { section: QuerySectionState }) {
  const { t } = useTranslation();
  return (
    <ToolbarToggle
      icon={<IconTerminal2 size={16} />}
      label={t("query.section")}
      open={section.open}
      onClick={section.toggle}
      count={0}
      controlsId={section.open ? section.panelId : undefined}
    />
  );
}
