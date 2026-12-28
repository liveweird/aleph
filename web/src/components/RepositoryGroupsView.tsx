import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, Box, Group, SegmentedControl, Stack, Text } from "@mantine/core";
import { IconTopologyStar3 } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getFileGroups, type FileGroups, type GroupGrain } from "../api/fileGroups";
import type { ElementDetail } from "../api/graph";
import type { RepositoryResponse } from "../api/repositories";
import { useElementSelection } from "../hooks/useElementSelection";
import { useFocusAfterMove } from "../hooks/useFocusAfterMove";
import { useGraphScope } from "../hooks/useGraphScope";
import { useRevision } from "../hooks/useRevision";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { useScopeElement } from "../hooks/useScopeElement";
import { openingPicks, packageNames, togglePick, type Grouping, type Pick } from "../utils/fileGroups";
import { formatCount } from "../utils/format";
import { loadErrorMessage } from "../utils/saveError";
import ElementPanel from "./ElementPanel";
import EmptyState from "./EmptyState";
import FileGroupsLegend from "./FileGroupsLegend";
import FileGroupsPicture from "./FileGroupsPicture";
import FileGroupsTable from "./FileGroupsTable";
import { STALE_OPACITY } from "./GraphPicture";
import GraphViewSwitch from "./GraphViewSwitch";
import LoadingBlock from "./LoadingBlock";
import ScopeBreadcrumbs from "./ScopeBreadcrumbs";

/** Files are the smallest thing the groups draw: what lies inside one is shown as its file. */
const holdsFiles = ({ category }: ElementDetail) => category === "MODULE" || category === "NAMESPACE" || category === "FILE";

/** The test and generated files of the scope, which are never grouped; nothing where there are none. */
function useLeftOut({ leftOut }: { leftOut: FileGroups["leftOut"] }): string | undefined {
  const { t, i18n } = useTranslation();
  const value = (count: number) => ({ count, value: formatCount(count, i18n.resolvedLanguage) });
  const list = [
    ...(leftOut.test > 0 ? [t("fileGroups.tests", value(leftOut.test))] : []),
    ...(leftOut.generated > 0 ? [t("fileGroups.generated", value(leftOut.generated))] : []),
  ];
  return list.length === 0 ? undefined : t("fileGroups.leftOut", { list: list.join(", ") });
}

function Empty({ data }: { data: FileGroups }) {
  const { t } = useTranslation();
  const leftOut = useLeftOut(data);
  return (
    <Stack gap={4} align="center">
      <EmptyState icon={IconTopologyStar3} label={t("fileGroups.empty")} />
      {leftOut && (
        <Text size="xs" c="dimmed">
          {leftOut}
        </Text>
      )}
    </Stack>
  );
}

/** One answer: what it holds, the colours, the picture and the table. The colours last as long as the scope. */
function Answer({
  data,
  by,
  scopeId,
  unread,
  onEnter,
  onOpen,
}: {
  data: FileGroups;
  by: Grouping;
  scopeId: number | undefined;
  /** The files of the revision whose references were not read: such a file can look tied to nothing. */
  unread: number;
  onEnter: (packageId: number) => void;
  onOpen: (fileId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const [chosen, setChosen] = useState<Pick[]>();
  const picks = useMemo(() => chosen ?? openingPicks(data), [chosen, data]);
  const pick = (packageId: number) => setChosen((before) => togglePick(before ?? openingPicks(data), packageId));
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const value = (number: number) => ({ count: number, value: count(number) });
  const leftOut = useLeftOut(data);
  const held = new Set(data.files.flatMap((file) => file.packageId ?? [])).size;
  const groups = data.groups.filter((group) => group.settled).length;
  const root = useRef<HTMLDivElement>(null);
  const toPicture = () => root.current!.querySelector<HTMLElement>('[data-place][tabindex="0"]')!.focus();

  return (
    <Stack gap="xs" ref={root}>
      <Text size="sm">
        {t("fileGroups.summary", {
          files: t("codeMap.total", value(data.files.length)),
          packages: t("fileGroups.packages", value(held)),
          groups: t("fileGroups.groups", value(groups)),
        })}
        {data.truncated && ` ${t("fileGroups.truncated", { shown: count(data.files.length), total: count(data.totalFiles) })}`}
        {leftOut && ` ${leftOut}`}
        {unread > 0 && ` ${t("indexing.overview.dependenciesMissing", { value: count(unread) })}`}
      </Text>
      <FileGroupsLegend names={packageNames(data)} picks={picks} onPick={pick} onLast={toPicture} />
      <FileGroupsPicture
        // Another arrangement starts at its own first place, with nothing lit.
        key={`${by} ${data.grain}`}
        data={data}
        by={by}
        picks={picks}
        scopeId={scopeId}
        onPick={pick}
        onEnter={onEnter}
        onOpen={onOpen}
      />
      <FileGroupsTable data={data} onOpen={onOpen} />
    </Stack>
  );
}

/** One setting of the picture, named by the words beside it. */
function Choice<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (next: T) => void;
}) {
  return (
    <Group gap={8}>
      <Text size="xs" fw={500} c="dimmed" id={id}>
        {label}
      </Text>
      <SegmentedControl size="xs" aria-labelledby={id} value={value} onChange={(next) => onChange(next as T)} data={options} />
    </Group>
  );
}

/** The files of one revision in groups: where it stands, how they are grouped, and the picture. */
export default function RepositoryGroupsView({
  revision,
  queryToggle,
  queryPanel,
}: {
  revision: NonNullable<RepositoryResponse["currentRevision"]>;
  queryToggle: ReactNode;
  queryPanel: ReactNode;
}) {
  const { t } = useTranslation();
  const scope = useGraphScope(revision.id);
  const { scopeId, by, grain, lose } = scope;
  const { trailRef, moveTo } = useFocusAfterMove(scopeId);
  const goTo = (to: number | undefined) => {
    moveTo(to);
    scope.show(to);
  };
  const selection = useElementSelection(revision.id);
  const { element, error: scopeError } = useScopeElement(revision.id, scopeId, lose);
  // A link or the other picture may stand on a type or a function: the groups stand on its file.
  const within = element !== undefined && !holdsFiles(element);
  const file = element?.ancestors.find((ancestor) => ancestor.category === "FILE")?.id;
  const { raise } = scope;
  useEffect(() => {
    if (within) raise(file);
  }, [within, file, raise]);
  const placed = scopeId === undefined || (element !== undefined && !within);
  const facts = useRevision(revision.id);
  const grouped = facts.data?.components.some((one) => one.component === "groups");

  const groups = useQuery({
    queryKey: ["revisions", revision.id, "file-groups", grain, scopeId],
    queryFn: () => getFileGroups(revision.id, { grain, scopeId }),
    enabled: grouped === true && placed,
    // The picture stays while another grain is on its way, never across places or revisions.
    placeholderData: (previous, query) =>
      query?.queryKey[1] === revision.id && query.queryKey[4] === scopeId ? previous : undefined,
  });
  useRevisionGone(facts.error);
  useRevisionGone(groups.error);
  const { data, isPlaceholderData: stale } = groups;
  const failure = facts.error ?? groups.error ?? scopeError;

  const picture = () => {
    if (grouped === false) {
      return (
        <Alert color="gray" variant="light">
          {t("fileGroups.notGrouped")}
        </Alert>
      );
    }
    if (!data) return failure ? null : <LoadingBlock mih={200} />;
    if (data.files.length === 0) return <Empty data={data} />;
    return (
      <Box opacity={stale ? STALE_OPACITY : undefined}>
        <Answer
          key={`${scopeId}`}
          data={data}
          by={by}
          scopeId={scopeId}
          unread={facts.data?.files.withoutReferences ?? 0}
          onEnter={goTo}
          onOpen={selection.open}
        />
      </Box>
    );
  };

  return (
    <Stack gap="xs">
      {scope.notice && (
        <Alert variant="light" color="gray" withCloseButton onClose={scope.dismissNotice}>
          {t(scope.notice === "revision" ? "graph.notice.revision" : "graph.notice.element")}
        </Alert>
      )}
      <Group gap="sm">
        {/* Narrower than this the switch goes to the next line, not the names into a column. */}
        <Box flex="1 1 10rem" miw={0} ref={trailRef}>
          <ScopeBreadcrumbs
            scoped={scopeId !== undefined}
            path={element ? [...element.ancestors, element] : []}
            onOpen={(crumb) => goTo(crumb?.id)}
          />
        </Box>
        <GraphViewSwitch view="groups" onLook={scope.look} />
        {queryToggle}
      </Group>
      {queryPanel}
      {/* With nothing to arrange there is nothing to choose. */}
      {grouped !== false && data?.files.length !== 0 && (
        <Group style={{ columnGap: 24, rowGap: 10 }}>
          <Choice<Grouping>
            id="groups-by"
            label={t("fileGroups.by.label")}
            value={by}
            options={[
              { value: "coupling", label: t("fileGroups.by.coupling") },
              { value: "package", label: t("fileGroups.by.package") },
            ]}
            onChange={scope.arrange}
          />
          <Choice<GroupGrain>
            id="groups-grain"
            label={t("fileGroups.grain.label")}
            value={grain}
            options={[
              { value: "COARSE", label: t("fileGroups.grain.COARSE") },
              { value: "FINE", label: t("fileGroups.grain.FINE") },
            ]}
            onChange={scope.cut}
          />
        </Group>
      )}
      {failure && (
        <Alert color="red" variant="light">
          {loadErrorMessage(failure, t)}
        </Alert>
      )}
      {picture()}
      <ElementPanel revisionId={revision.id} selection={selection} />
    </Stack>
  );
}
