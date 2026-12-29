import { useState, type ReactNode } from "react";
import { Alert, Group, List, Pagination, Stack, Text } from "@mantine/core";
import { keepPreviousData, useQuery, type QueryKey } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { PAGER_CONTROL_NAMES } from "../utils/pager";
import { loadErrorMessage } from "../utils/saveError";
import LoadingBlock from "./LoadingBlock";

const PAGE_SIZE = 20;

/** A list inside a panel, 20 a page, read when it is shown. */
export default function PagedList<T>({
  label,
  queryKey,
  load,
  emptyLabel,
  itemKey,
  children,
}: {
  label: string;
  queryKey: QueryKey;
  load: (page: number, pageSize: number) => Promise<{ items: T[]; total: number; period?: { commits: number } }>;
  emptyLabel: string;
  itemKey: (item: T) => string | number;
  children: (item: T) => ReactNode;
}) {
  const { t } = useTranslation();
  // Another list, as of another period, starts at its first page.
  const list = JSON.stringify(queryKey);
  const [asked, setAsked] = useState({ list, page: 1 });
  const page = asked.list === list ? asked.page : 1;
  const setPage = (next: number) => setAsked({ list, page: next });
  const { data, isError, error } = useQuery({
    queryKey: [...queryKey, page],
    queryFn: () => load(page, PAGE_SIZE),
    placeholderData: keepPreviousData,
  });
  useRevisionGone(error);

  if (isError) {
    return (
      <Alert color="red" variant="light">
        {loadErrorMessage(error, t)}
      </Alert>
    );
  }
  if (!data) return <LoadingBlock />;
  if (data.total === 0) {
    return (
      <Text size="sm" c="dimmed">
        {data.period?.commits === 0 ? t("period.none") : emptyLabel}
      </Text>
    );
  }
  const pages = Math.ceil(data.total / PAGE_SIZE);
  return (
    <Stack gap="sm">
      <Text size="xs" c="dimmed">
        {t("common.table.total", { count: data.total })}
      </Text>
      <List listStyleType="none" spacing="sm" aria-label={label}>
        {data.items.map((item) => (
          <List.Item key={itemKey(item)} styles={{ itemWrapper: { display: "block" }, itemLabel: { display: "block" } }}>
            {children(item)}
          </List.Item>
        ))}
      </List>
      {pages > 1 && (
        <Group component="nav" aria-label={t("elements.pages", { list: label })} justify="center">
          <Pagination
            size="sm"
            value={page}
            onChange={setPage}
            total={pages}
            siblings={0}
            withEdges
            getControlProps={(control) => ({ "aria-label": t(PAGER_CONTROL_NAMES[control]) })}
          />
        </Group>
      )}
    </Stack>
  );
}
