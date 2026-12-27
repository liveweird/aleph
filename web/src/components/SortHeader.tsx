import type { ReactNode } from "react";
import { Group, Table, UnstyledButton } from "@mantine/core";
import { IconArrowDown, IconArrowUp, IconArrowsSort } from "@tabler/icons-react";

export type SortDir = "asc" | "desc";

/**
 * A sortable column header cycling the list sort (pair with usePagedSort's toggleSort).
 * Renders its own `Table.Th` so the sort state also lands as `aria-sort` on the header
 * cell — the icon alone is mouse-eyes-only.
 */
export default function SortHeader<F extends string>({
  field,
  label,
  activeField,
  activeDir,
  onToggle,
  help,
}: {
  field: F;
  label: string;
  activeField: F;
  activeDir: SortDir;
  onToggle: (field: F) => void;
  /** A second control beside the sort button, about the column. The column is still named by its label alone. */
  help?: ReactNode;
}) {
  const isActive = activeField === field;
  const Icon = !isActive ? IconArrowsSort : activeDir === "asc" ? IconArrowUp : IconArrowDown;
  const direction = activeDir === "asc" ? "ascending" : "descending";
  const sort = (
    <UnstyledButton
      onClick={() => onToggle(field)}
      // Mantine gives the button its own font size; a sortable header reads like its plain neighbours.
      fz="inherit"
      style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 600 }}
    >
      <span>{label}</span>
      <Icon size={14} stroke={1.5} opacity={isActive ? 1 : 0.4} />
    </UnstyledButton>
  );
  return (
    <Table.Th aria-sort={isActive ? direction : "none"} aria-label={help ? label : undefined}>
      {help ? (
        <Group gap={2} wrap="nowrap">
          {sort}
          {help}
        </Group>
      ) : (
        sort
      )}
    </Table.Th>
  );
}
