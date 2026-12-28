import { useTranslation } from "react-i18next";
import { Group, Pagination, Select, Text } from "@mantine/core";
import { PAGE_SIZE_OPTIONS } from "../hooks/usePagedSort";
import { PAGER_CONTROL_NAMES } from "../utils/pager";

/** The shared list footer: total count, rows-per-page picker, and the pager. */
export default function PaginationBar({
  total,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: {
  /** Undefined where it is not known, and then not said. */
  total: number | undefined;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  const { t } = useTranslation();
  const totalPages = Math.max(1, Math.ceil((total ?? 0) / pageSize));
  return (
    <Group justify="space-between" align="center">
      <Text size="sm" c="dimmed">
        {total !== undefined && t("common.table.total", { count: total })}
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
          getControlProps={(control) => ({ "aria-label": t(PAGER_CONTROL_NAMES[control]) })}
        />
      </Group>
    </Group>
  );
}
