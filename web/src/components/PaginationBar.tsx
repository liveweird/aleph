import { useTranslation } from "react-i18next";
import { Group, Pagination, Select, Text } from "@mantine/core";
import { PAGE_SIZE_OPTIONS } from "../hooks/usePagedSort";

// The edge and arrow controls are icon-only; without names they fail WCAG 4.1.2.
const CONTROL_NAMES = {
  first: "common.table.firstPage",
  previous: "common.table.previousPage",
  next: "common.table.nextPage",
  last: "common.table.lastPage",
} as const;

/** The shared list footer: total count, rows-per-page picker, and the pager. */
export default function PaginationBar({
  total,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: {
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  const { t } = useTranslation();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <Group justify="space-between" align="center">
      <Text size="sm" c="dimmed">
        {t("common.table.total", { count: total })}
      </Text>
      <Group gap="sm" align="center">
        <Select
          size="xs"
          aria-label={t("common.table.rowsPerPage")}
          data={PAGE_SIZE_OPTIONS.map((n) => ({
            value: String(n),
            label: t("common.table.perPage", { count: n }),
          }))}
          value={String(pageSize)}
          onChange={(v) => {
            if (v) onPageSizeChange(Number(v));
          }}
          allowDeselect={false}
          w={110}
        />
        <Pagination
          value={page}
          onChange={onPageChange}
          total={totalPages}
          siblings={1}
          withEdges
          getControlProps={(control) => ({ "aria-label": t(CONTROL_NAMES[control]) })}
        />
      </Group>
    </Group>
  );
}
