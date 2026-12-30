import { useState, type ReactNode } from "react";
import { Alert, Group, List, Pagination, Stack, Text } from "@mantine/core";
import { keepPreviousData, useQuery, type QueryKey } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { PAGER_CONTROL_NAMES } from "../utils/pager";
import { loadErrorMessage } from "../utils/saveError";
import LoadingBlock from "./LoadingBlock";

const PAGE_SIZE = 20;

/** What a list reads. `period` comes with a list that counts a period of history. */
type Page<T> = { items: T[]; total: number; period?: { commits: number } };

/**
 * A list inside a panel, 20 a page, read when it is shown. Another [queryKey] starts again at its first page. [header]
 * stands over the list in every state, so that a control in it stays where it is while the list changes.
 */
export default function PagedList<T, P extends Page<T> = Page<T>>({
  label,
  queryKey,
  load,
  header,
  emptyLabel,
  itemKey,
  children,
}: {
  label: string;
  queryKey: QueryKey;
  load: (page: number, pageSize: number) => Promise<P>;
  header?: (page: P | undefined) => ReactNode;
  emptyLabel: string | ((page: P) => string);
  itemKey: (item: T) => string | number;
  children: (item: T) => ReactNode;
}) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const asked = JSON.stringify(queryKey);
  const [seen, setSeen] = useState(asked);
  // Adjusted while rendering, so that the earlier page number is never asked of the new list.
  if (seen !== asked) {
    setSeen(asked);
    setPage(1);
  }
  const { data, isError, error } = useQuery({
    queryKey: [...queryKey, page],
    queryFn: () => load(page, PAGE_SIZE),
    placeholderData: keepPreviousData,
  });
  useRevisionGone(error);

  const body = () => {
    if (isError) {
      return (
        <Alert color="red" variant="light">
          {loadErrorMessage(error, t)}
        </Alert>
      );
    }
    if (!data) return <LoadingBlock />;
    if (data.total === 0) {
      const nothing = typeof emptyLabel === "string" ? emptyLabel : emptyLabel(data);
      return (
        <Text size="sm" c="dimmed">
          {/* A period with no commit says more than what the list otherwise says of nothing. */}
          {data.period?.commits === 0 ? t("period.none") : nothing}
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
  };

  if (!header) return body();
  return (
    <Stack gap="sm">
      {header(isError ? undefined : data)}
      {body()}
    </Stack>
  );
}
