import { useState } from "react";
import { Anchor, Group, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { listCoChangeCommits, listCoChanges, type CoChange } from "../api/coChanges";
import type { Revision } from "../api/revisions";
import { usePeriod } from "../hooks/usePeriod";
import { DEPENDENCY_LABELS, SET_ASIDE_LABELS } from "../utils/coChanges";
import { formatCount } from "../utils/format";
import { revealHidden } from "../utils/hiddenText";
import { missingChangesLabel } from "../utils/measures";
import CoChangedPath from "./CoChangedPath";
import ColumnHelp from "./ColumnHelp";
import CommitsToggle from "./CommitsToggle";
import NotComputed from "./NotComputed";
import PagedList from "./PagedList";

/** The files that keep changing together with one file, the strongest pair first, without those set aside. */
export default function CoChangedWith({
  revision,
  elementId,
  onOpenElement,
}: {
  revision: Revision;
  elementId: number;
  onOpenElement?: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const [all, setAll] = useState(false);
  const { query, key } = usePeriod();
  const counted = revision.history?.coChanges;
  if (!counted) return <NotComputed>{t(missingChangesLabel(revision))}</NotComputed>;

  const renderPair = (pair: CoChange) => {
    const other = pair.first.elementId === elementId ? pair.second : pair.first;
    const files = { first: revealHidden(pair.first.path), second: revealHidden(pair.second.path) };
    return (
      <Stack gap={2}>
        <div>
          <CoChangedPath file={other} onOpen={onOpenElement} />
        </div>
        <Group gap="md">
          <Text size="xs">
            {t("coChanges.panel.shared", { count: pair.shared, value: formatCount(pair.shared, i18n.resolvedLanguage) })}
          </Text>
          <Text size="xs">
            {t("coChanges.panel.between", { words: t(DEPENDENCY_LABELS[pair.dependency]) })}
          </Text>
          {pair.setAside !== "NONE" && (
            <Text size="xs">{t("coChanges.panel.setAside", { reason: t(SET_ASIDE_LABELS[pair.setAside]) })}</Text>
          )}
        </Group>
        <CommitsToggle
          buttonName={t("coChanges.commits.button", files)}
          label={t("coChanges.commits.list", files)}
          queryKey={["co-change-commits", revision.id, pair.id, ...key]}
          onOpenElement={onOpenElement}
          load={(page, pageSize) => listCoChangeCommits(revision.id, pair.id, { page, pageSize, ...query })}
        />
      </Stack>
    );
  };

  return (
    <Stack gap="xs">
      <Group gap={4} wrap="nowrap" align="flex-start">
        <Text size="xs" c="dimmed">
          {t("coChanges.panel.rule")}
          {counted.leftOut > 0 &&
            ` ${t("coChanges.weakest", { value: formatCount(counted.leftOut, i18n.resolvedLanguage) })}`}
        </Text>
        <ColumnHelp column={t("coChanges.column.between")}>{t("coChanges.help.between")}</ColumnHelp>
      </Group>
      <Text size="sm">
        {t(all ? "coChanges.panel.all" : "coChanges.leftOut.asidesOut")}{" "}
        <Anchor component="button" type="button" size="sm" underline="always" onClick={() => setAll(!all)}>
          {t(all ? "coChanges.panel.hide" : "coChanges.leftOut.show")}
        </Anchor>
      </Text>
      <PagedList<CoChange>
        // Another choice is another list, which starts at its first page.
        key={String(all)}
        label={t("coChanges.panel.title")}
        queryKey={["co-changes", revision.id, "element", elementId, all, ...key]}
        load={(page, pageSize) =>
          listCoChanges(revision.id, { elementId, setAside: all ? undefined : ["NONE"], page, pageSize, ...query })
        }
        emptyLabel={t("coChanges.panel.none")}
        itemKey={(pair) => pair.id}
      >
        {renderPair}
      </PagedList>
    </Stack>
  );
}
