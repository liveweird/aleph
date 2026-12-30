import type { ComponentProps } from "react";
import { Group, Stack, Text } from "@mantine/core";
import type { QueryKey } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { ElementCommit } from "../api/elements";
import { formatDate } from "../utils/dateTime";
import { formatCount } from "../utils/format";
import { COMMIT_KIND_LABELS } from "../utils/indexLabels";
import CodeText from "./CodeText";
import CommitRef from "./CommitRef";
import ElementLink from "./ElementLink";
import PagedList from "./PagedList";

/** Commits, the latest first: the first line, the kind, the date and the id of each. No authors. */
export default function CommitList({
  label,
  queryKey,
  load,
  onOpenElement,
}: {
  label: string;
  queryKey: QueryKey;
  load: ComponentProps<typeof PagedList<ElementCommit>>["load"];
  /** What a plain click on the name of what a change reached most does, where the view opens elements. */
  onOpenElement?: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  return (
    <PagedList<ElementCommit>
      label={label}
      queryKey={queryKey}
      load={load}
      emptyLabel={t("measures.changes.noCommits")}
      itemKey={(row) => row.commit}
    >
      {(row) => (
        <Stack gap={2}>
          <Text size="sm">
            <CodeText text={row.summary} />
          </Text>
          <Group gap="md">
            <Text size="xs">{t(COMMIT_KIND_LABELS[row.kind])}</Text>
            <Text size="xs" c="dimmed">
              {formatDate(row.authoredAt, i18n.resolvedLanguage)}
            </Text>
            <CommitRef commit={row.commit} length={8} size="xs" c="dimmed" ff="monospace" />
            {row.reached && (
              <Text size="xs">
                {t("reach.commit", { value: formatCount(row.reached.others, i18n.resolvedLanguage) })}{" "}
                <ElementLink element={row.reached.through} onOpen={onOpenElement} inherit />
              </Text>
            )}
          </Group>
        </Stack>
      )}
    </PagedList>
  );
}
