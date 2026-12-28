import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Alert, Button, Code, Divider, Drawer, Group, Pagination, Stack, Table, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { listDependencySites, type Level, type SiteQuery } from "../api/graph";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { CATEGORY_LABELS, DEPENDENCY_LABELS } from "../utils/graphLabels";
import { drawnDependencies, kindWords, type GraphDependency, type GraphElement } from "../utils/graphModel";
import { revealHidden } from "../utils/hiddenText";
import { formatCount } from "../utils/format";
import { PAGER_CONTROL_NAMES } from "../utils/pager";
import { loadErrorMessage } from "../utils/saveError";
import CertaintyBadge from "./CertaintyBadge";
import CodeText from "./CodeText";
import DataTable from "./DataTable";
import LoadingBlock from "./LoadingBlock";
import QualifiedName from "./QualifiedName";
import SourcePlace from "./SourcePlace";

const SITES_PER_PAGE = 20;

function End({ heading, element, onOpen }: { heading: string; element: GraphElement; onOpen: () => void }) {
  const { t } = useTranslation();
  return (
    <Stack gap={2} component="section" aria-label={heading}>
      <Text size="xs" c="dimmed" fw={600}>
        {heading}
      </Text>
      <Group gap="xs" justify="space-between" wrap="nowrap" align="flex-start">
        <div style={{ minWidth: 0, overflowWrap: "anywhere" }}>
          <Text size="sm" fw={600}>
            <CodeText text={element.name} />
          </Text>
          {/* The exact kind says what a reader asks; the neutral category waits in the tooltip. */}
          <Text size="xs" c="dimmed" w="fit-content" title={t(CATEGORY_LABELS[element.category])}>
            {element.kindLabel ?? kindWords(element.kind)}
          </Text>
          {element.qualifiedName !== undefined && (
            // A block, so that the grey stays behind a place, which is a box of its own with its link beside it.
            <Code style={{ display: "block", width: "fit-content", overflowWrap: "anywhere" }}>
              <QualifiedName element={{ ...element, qualifiedName: element.path ?? element.qualifiedName }} />
            </Code>
          )}
        </div>
        {/* The name stands beside it: only a screen reader needs it again, and a long one would leave no room. */}
        <Button
          variant="default"
          size="xs"
          onClick={onOpen}
          style={{ flexShrink: 0 }}
          aria-label={t("graph.dependencyPanel.details", { name: element.name })}
        >
          {t("graph.dependencyPanel.show")}
        </Button>
      </Group>
    </Stack>
  );
}

/** The level, scope and filters of the picture a line is on, under which its places are asked for. */
export interface PlacesAsked {
  level: Level;
  scopeId?: number;
  filters: Pick<SiteQuery, "category" | "kind" | "certainty" | "test">;
}

/** The places in the code that state the dependencies of one line. */
function Evidence({
  revisionId,
  asked,
  sourceId,
  targetId,
  kindLabels,
}: {
  revisionId: number;
  asked: PlacesAsked;
  sourceId: number;
  targetId: number;
  kindLabels: ReadonlyMap<string, string>;
}) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const { level, scopeId, filters } = asked;
  const query: SiteQuery = { ...filters, level, scopeId, sourceId, targetId, page, pageSize: SITES_PER_PAGE };
  const sites = useQuery({
    queryKey: ["revisions", revisionId, "dependency-sites", query],
    queryFn: () => listDependencySites(revisionId, query),
    placeholderData: keepPreviousData,
  });
  useRevisionGone(sites.error);
  // Candidates stand beside the others, never added to them.
  const sure = sites.data ? sites.data.totals.exact + sites.data.totals.container : 0;
  const candidates = sites.data?.totals.candidate ?? 0;
  const pages = sites.data ? Math.ceil(sites.data.total / SITES_PER_PAGE) : 0;

  return (
    <>
      <Divider />
      <Title order={3} size="h4">
        {t("graph.dependencyPanel.evidence")}
      </Title>
      {sites.isError && (
        <Alert color="red" variant="light">
          {loadErrorMessage(sites.error, t)}
        </Alert>
      )}
      {sites.isLoading && <LoadingBlock />}
      {sites.data && (
        <>
          <Text size="sm" c="dimmed">
            {sites.data.total === 0
              ? t("graph.dependencyPanel.noPlaces")
              : t(
                  sure > 0 && candidates > 0
                    ? "graph.dependencyPanel.listedBesideCandidates"
                    : "graph.dependencyPanel.listed",
                  { listed: sites.data.total, all: sure || candidates, candidates },
                )}
          </Text>
          <Stack component="ul" gap="sm" m={0} p={0} style={{ listStyle: "none" }}>
            {sites.data.items.map((site, index) => (
              <Stack component="li" key={index} gap={2}>
                <SourcePlace path={site.path} lineStart={site.line} />
                <Group gap="xs">
                  <Text size="xs" style={{ overflowWrap: "anywhere" }}>
                    <CodeText text={site.source.name} />{" "}
                    {revealHidden(kindLabels.get(site.kind) ?? kindWords(site.kind))}{" "}
                    <CodeText text={site.target.name} />
                  </Text>
                  <CertaintyBadge certainty={site.certainty} />
                </Group>
                {site.note !== undefined && (
                  <Text size="xs" c="dimmed" style={{ overflowWrap: "anywhere" }}>
                    {revealHidden(site.note)}
                  </Text>
                )}
              </Stack>
            ))}
          </Stack>
          {pages > 1 && (
            <nav aria-label={t("graph.dependencyPanel.pages")}>
              <Pagination
                size="sm"
                value={page}
                onChange={setPage}
                total={pages}
                getControlProps={(control) => ({ "aria-label": t(PAGER_CONTROL_NAMES[control]) })}
              />
            </nav>
          )}
        </>
      )}
    </>
  );
}

/**
 * One edge of a graph: its two ends, how often each category of dependency is stated and how surely, and with [places]
 * the places in the code that state it, under the same level, scope and filters as the graph. Without the scope, an end
 * outside it would stand for less than it does in the graph, and fewer places would be listed than the edge counts.
 */
export default function DependencyDrawer({
  revisionId,
  source,
  target,
  counts,
  places,
  kindLabels,
  onClose,
  onOpenElement,
}: {
  revisionId: number;
  source: GraphElement;
  target: GraphElement;
  counts: GraphDependency["counts"];
  places?: PlacesAsked;
  kindLabels: ReadonlyMap<string, string>;
  onClose: () => void;
  onOpenElement: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const sourceId = Number(source.id);
  const targetId = Number(target.id);
  // The same order as on the edge: surest first, then the largest.
  const [dependency] = drawnDependencies([source, target], [{ sourceId: source.id, targetId: target.id, counts }]);

  return (
    <Drawer opened position="right" size="lg" onClose={onClose} title={t("graph.dependencyPanel.title")}>
      <Stack gap="md">
        <End heading={t("graph.dependencyPanel.from")} element={source} onOpen={() => onOpenElement(sourceId)} />
        <End heading={t("graph.dependencyPanel.to")} element={target} onOpen={() => onOpenElement(targetId)} />
        <Divider />
        <DataTable label={t("graph.dependencyPanel.counts")}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t("graph.dependencyPanel.category")}</Table.Th>
              <Table.Th>{t("graph.dependencyPanel.certainty")}</Table.Th>
              <Table.Th ta="right">{t("graph.dependencyPanel.places")}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {dependency.counts.map((count) => (
              <Table.Tr key={`${count.category} ${count.certainty}`}>
                <Table.Td>{t(DEPENDENCY_LABELS[count.category])}</Table.Td>
                <Table.Td>
                  <CertaintyBadge certainty={count.certainty} />
                </Table.Td>
                <Table.Td ta="right">{formatCount(count.count, i18n.resolvedLanguage)}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </DataTable>
        {places && (
          <Evidence
            revisionId={revisionId}
            asked={places}
            sourceId={sourceId}
            targetId={targetId}
            kindLabels={kindLabels}
          />
        )}
      </Stack>
    </Drawer>
  );
}
