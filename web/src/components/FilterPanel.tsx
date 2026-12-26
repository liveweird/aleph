import { type ReactNode } from "react";
import { Group, Paper } from "@mantine/core";
import { IconFilter } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { isBoolean, useStoredState } from "../hooks/useStoredState";
import ToolbarToggle from "./ToolbarToggle";

/**
 * The collapsible filter drawer above every list table: collapsed by default, open state
 * persisted per view, with an active-filter-count badge on the toggle.
 */
export default function FilterPanel({
  activeFilterCount,
  storageKey,
  children,
}: {
  activeFilterCount: number;
  storageKey: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useStoredState(`${storageKey}.filtersOpen`, false, isBoolean);
  const panelId = `${storageKey}-filter-panel`;
  return (
    <div>
      <Group mb={open ? "sm" : 0}>
        <ToolbarToggle
          icon={<IconFilter size={16} />}
          label={t("common.filter.title")}
          open={open}
          onClick={() => setOpen(!open)}
          count={activeFilterCount}
          controlsId={open ? panelId : undefined}
        />
      </Group>
      {open && (
        <Paper id={panelId} withBorder radius="md" p="sm" bg="var(--mantine-color-default-hover)">
          <Group align="flex-end" gap="sm">
            {children}
          </Group>
        </Paper>
      )}
    </div>
  );
}
