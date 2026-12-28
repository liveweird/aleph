import { useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { Alert, Box, Button, Group, NativeSelect, SegmentedControl, Stack, Text } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { IconTopologyStar3 } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getElement, getGraph, type ElementDetail, type ElementRef, type Graph, type Level } from "../api/graph";
import { ApiError } from "../api/http";
import type { RepositoryResponse } from "../api/repositories";
import type { Revision } from "../api/revisions";
import { useFocusAfterMove } from "../hooks/useFocusAfterMove";
import { useGraphFilterState } from "../hooks/useGraphFilterState";
import { GraphMarkContext } from "../hooks/useGraphNodeEvents";
import { useGraphScope } from "../hooks/useGraphScope";
import { useKinds } from "../hooks/useKinds";
import { useRevision } from "../hooks/useRevision";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { useStoredState } from "../hooks/useStoredState";
import { LARGE_GRAPH_NODES } from "../utils/graphLayout";
import type { GraphElement, GraphSelection } from "../utils/graphModel";
import { drillLevel, graphData, LEVEL_LABELS, levelsInside } from "../utils/graphScope";
import { isMapMeasure, MAP_MEASURE_STYLES, MAP_MEASURES, type MapMeasure } from "../utils/mapMeasures";
import { missingMeasureLabel } from "../utils/measures";
import { loadErrorMessage } from "../utils/saveError";
import DependencyDrawer from "./DependencyDrawer";
import DependencyGraph from "./DependencyGraph";
import ElementDrawer from "./ElementDrawer";
import EmptyState from "./EmptyState";
import FilterPanel from "./FilterPanel";
import GraphCompleteness from "./GraphCompleteness";
import GraphFilters from "./GraphFilters";
import GraphPackageChoice from "./GraphPackageChoice";
import LoadingBlock from "./LoadingBlock";
import ScopeBreadcrumbs from "./ScopeBreadcrumbs";

/**
 * How long a selection waits before its panel opens, so that the second click of a double click still reaches the
 * element rather than the panel's overlay.
 */
const PANEL_DELAY_MS = 300;
/** How faint the picture before the one asked for is drawn. */
const STALE_OPACITY = 0.45;

/** More files than this, outside one package, cannot be read in one picture: a package is chosen first. */
const FILES_AT_ONCE = 100;

const EMPTIED = {
  categories: "graph.state.emptied.categories",
  kinds: "graph.state.emptied.kinds",
  certainties: "graph.state.emptied.certainties",
} as const;

/**
 * The selection and whether its panel was closed; one `asked` for from a panel opens at once. It may name an element
 * that the graph does not draw.
 */
type Panel = { selection: GraphSelection | null; closed: boolean; asked?: boolean; view: string };

/** No mark, as the device remembers it. */
const NO_MARK = "none";
type Mark = MapMeasure | typeof NO_MARK;
const isMark = (value: unknown) => value === NO_MARK || isMapMeasure(value);

/** Where the graph stands, at which level it is drawn and what its boxes are marked with. */
function ScopeBar({
  trailRef,
  scoped,
  element,
  level,
  levels,
  mark,
  onMove,
  onLevel,
  onMark,
}: {
  trailRef: Ref<HTMLDivElement>;
  scoped: boolean;
  /** The scope's element, once it is known. */
  element?: ElementDetail;
  level?: Level;
  levels: Level[];
  onMove: (scopeId: number | undefined, level: Level) => void;
  onLevel: (level: Level) => void;
  mark: Mark;
  onMark: (mark: Mark) => void;
}) {
  const { t } = useTranslation();
  // The level stays where the new scope allows it.
  const open = (crumb: ElementRef | undefined) => {
    const inside = levelsInside(crumb?.category);
    const otherwise = crumb ? inside[0] : "NAMESPACE";
    onMove(crumb?.id, inside.includes(level!) ? level! : otherwise);
  };
  return (
    <>
      <Box flex={1} miw={0} ref={trailRef}>
        <ScopeBreadcrumbs scoped={scoped} path={element ? [...element.ancestors, element] : []} onOpen={open} />
      </Box>
      <Group gap={8}>
        <Text size="xs" fw={500} c="dimmed" id="graph-level">
          {t("graph.level.label")}
        </Text>
        <SegmentedControl
          size="xs"
          aria-labelledby="graph-level"
          value={level ?? ""}
          onChange={(next) => onLevel(next as Level)}
          data={levels.map((value) => ({ value, label: t(LEVEL_LABELS[value]) }))}
        />
        <Text size="xs" fw={500} c="dimmed" id="graph-mark">
          {t("graph.mark.label")}
        </Text>
        <NativeSelect
          size="xs"
          aria-labelledby="graph-mark"
          value={mark}
          onChange={(event) => onMark(event.currentTarget.value as Mark)}
          data={[
            { value: NO_MARK, label: t("graph.mark.none") },
            ...MAP_MEASURES.map((value) => ({ value, label: t(MAP_MEASURE_STYLES[value].label) })),
          ]}
        />
      </Group>
    </>
  );
}

function LoadFailure({ error }: { error: unknown }) {
  const { t } = useTranslation();
  return (
    <Alert color="red" variant="light">
      {loadErrorMessage(error, t)}
    </Alert>
  );
}

/** Says why every box is hatched, where every box is: else the reader would have to guess. */
function NothingMarked({
  measure,
  nodes,
  revision,
}: {
  measure: MapMeasure;
  nodes: readonly GraphElement[];
  revision: Revision | undefined;
}) {
  const { t } = useTranslation();
  const inside = nodes.filter((node) => !node.context && !node.external);
  const { of } = MAP_MEASURE_STYLES[measure];
  if (!revision || inside.length === 0 || inside.some((node) => of(node) !== undefined)) return null;
  const canHave = inside.some((node) => node.category === "FILE" || node.category === "TYPE");
  const otherwise = measure === "recentReaching" && !canHave ? "graph.mark.onlyFiles" : "graph.mark.nothing";
  return (
    <Text size="xs" c="dimmed">
      {t(missingMeasureLabel(measure, revision) ?? otherwise)}
    </Text>
  );
}

/** Whether [graph] has elements and nothing between them, and what to say then. */
const edgeless = (graph: Graph | undefined) => graph !== undefined && graph.nodes.length > 0 && graph.edges.length === 0;
const FILTERED_OUT = "graph.completeness.filteredOut";
const NO_DEPENDENCIES = "graph.completeness.noDependencies";

const staleOpacity = (stale: boolean) => (stale ? STALE_OPACITY : undefined);

/** Whether [graph] is a file picture too large to read that nobody asked to have drawn. */
function unreadUnasked(graph: Graph | undefined, revisionId: number, drawnAnyway: string | null): boolean {
  if (graph?.level !== "FILE" || graph.totalNodes <= FILES_AT_ONCE) return false;
  return drawnAnyway !== `${revisionId} FILE ${graph.scopeId}`;
}

/** The canvas fills what the window has left, and stays usable on a low one. */
function PictureFrame({ stale, children }: { stale: boolean; children: ReactNode }) {
  return (
    <Box flex={1} mih="24rem" pos="relative" display="flex" style={{ flexDirection: "column" }} aria-busy={stale}>
      {stale && (
        <Box pos="absolute" top={8} left={0} right={0} style={{ zIndex: 5, pointerEvents: "none" }}>
          <LoadingBlock py={0} />
        </Box>
      )}
      <Box flex={1} display="flex" opacity={staleOpacity(stale)} style={{ flexDirection: "column" }}>
        {children}
      </Box>
    </Box>
  );
}

/** The graph of one revision: its scope and filters, what it leaves out, the canvas and the panels. */
export default function RepositoryGraphView({
  revision,
}: {
  revision: NonNullable<RepositoryResponse["currentRevision"]>;
}) {
  const { t } = useTranslation();
  const scope = useGraphScope(revision.id);
  const { scopeId, lose, correct } = scope;
  const { trailRef, moveTo } = useFocusAfterMove(scopeId);
  /** A move made from the page itself, which takes the focus along. */
  const goTo = (to: number | undefined, at: Level) => {
    moveTo(to);
    scope.show(to, at);
  };
  // Asked for what the graph cannot say: whether dependencies were looked for at all, and in which files they were not.
  const facts = useRevision(revision.id);

  const [mark, setMark] = useStoredState<Mark>("graph.mark", NO_MARK, isMark);
  const measure = mark === NO_MARK ? null : mark;

  const kinds = useKinds();
  const dependencyKinds = useMemo(() => kinds.dependencyKinds ?? [], [kinds.dependencyKinds]);
  const kindIds = useMemo(() => dependencyKinds.map((k) => k.kind), [dependencyKinds]);
  const kindLabels = useMemo(
    () => new Map([...(kinds.elementKinds ?? []), ...dependencyKinds].map((k) => [k.kind, k.label])),
    [kinds.elementKinds, dependencyKinds],
  );
  const filters = useGraphFilterState("graph", kindIds, kinds.isLoading);

  const element = useQuery({
    queryKey: ["revisions", revision.id, "elements", scopeId],
    queryFn: () => getElement(revision.id, scopeId!),
    enabled: scopeId !== undefined,
  });
  const unknownScope = element.error instanceof ApiError && element.error.status === 404;
  useEffect(() => {
    if (unknownScope) lose();
  }, [unknownScope, lose]);

  // The levels inside the scope are known once its element is: until then there is none to ask for, and a level it
  // does not allow is replaced.
  const scopeElement = scopeId === undefined ? undefined : element.data;
  const levels = scopeId !== undefined && !scopeElement ? [] : levelsInside(scopeElement?.category);
  const level: Level | undefined = scope.level !== undefined && levels.includes(scope.level) ? scope.level : levels[0];
  const wrongLevel = level !== undefined && level !== scope.level;
  useEffect(() => {
    if (wrongLevel) correct(level);
  }, [wrongLevel, level, correct]);

  const nothingAsked = filters.emptied.length > 0;
  const graph = useQuery({
    queryKey: ["revisions", revision.id, "graph", level, scopeId, filters.values],
    queryFn: () => getGraph(revision.id, { ...filters.values, level: level!, scopeId, limit: LARGE_GRAPH_NODES }),
    enabled: level !== undefined && filters.ready && !nothingAsked,
    // The picture stays while a filter is applied, never across revisions.
    placeholderData: (previous, query) => (query?.queryKey[1] === revision.id ? previous : undefined),
  });
  useRevisionGone(graph.error);

  const anonymous = t("graph.anonymous");
  const drawn = useMemo(
    () => (graph.data ? graphData(graph.data, kindLabels, anonymous) : undefined),
    [graph.data, kindLabels, anonymous],
  );

  // The selection belongs to one picture.
  const view = `${revision.id} ${level} ${scopeId}`;
  const [drawnAnyway, setDrawnAnyway] = useState<string | null>(null);
  // Files of the whole repository or of a module. The answer in hand may still be the one before.
  const tooManyFiles =
    level === "FILE" &&
    graph.data?.level === "FILE" &&
    graph.data.totalNodes > FILES_AT_ONCE &&
    (scopeId === undefined || scopeElement?.category === "MODULE") &&
    drawnAnyway !== view;
  // While the picture asked for is on its way, the one before stays, dimmed. A file picture too large to read, drawn
  // for nobody, is not shown: that is what the chooser was there to spare.
  const stale = graph.isPlaceholderData;
  const unwanted = stale && !tooManyFiles && unreadUnasked(graph.data, revision.id, drawnAnyway);
  const [panel, setPanel] = useState<Panel>({ selection: null, closed: true, view });
  if (panel.view !== view) setPanel({ selection: null, closed: true, view });
  const { selection } = panel;
  const select = (next: GraphSelection | null) => setPanel({ selection: next, closed: next === null, view });
  const [settled] = useDebouncedValue(selection, PANEL_DELAY_MS);
  const open = !panel.closed && (panel.asked || settled === selection) ? selection : null;

  // The panels are mounted only while open, so the focus is put back here: to where it was before the first of them.
  const opener = useRef<HTMLElement | null>(null);
  const isPanelOpen = open !== null;
  useEffect(() => {
    opener.current = isPanelOpen ? (opener.current ?? (document.activeElement as HTMLElement | null)) : null;
  }, [isPanelOpen]);
  const close = () => {
    const from = opener.current;
    opener.current = null;
    setPanel({ selection, closed: true, view });
    setTimeout(() => from?.focus());
  };
  const openElement = (elementId: number) =>
    setPanel({ selection: { type: "node", id: String(elementId) }, closed: false, asked: true, view });

  const openNode = (id: string) => {
    const node = drawn!.nodes.find((n) => n.id === id)!;
    // A neighbour outside the scope is at the scope's own level: it takes the scope's place.
    const next = node.context ? level! : drillLevel(node.category);
    if (next !== null) goTo(Number(id), next);
  };

  const end = (id: string) => drawn?.nodes.find((n) => n.id === id);
  const edge =
    open?.type === "edge"
      ? drawn?.edges.find((e) => e.sourceId === open.sourceId && e.targetId === open.targetId)
      : undefined;

  const { values } = filters;
  const narrowed = Boolean(values.category ?? values.kind ?? values.certainty);
  const hiding = [
    ...(narrowed ? [t("graph.state.hiding.dependencies")] : []),
    ...(values.external === false ? [t("graph.state.hiding.external")] : []),
    ...(values.test === false ? [t("graph.state.hiding.test")] : []),
  ];
  const noEdges = edgeless(graph.data) ? t(narrowed ? FILTERED_OUT : NO_DEPENDENCIES) : undefined;

  // A picture of what the address says stays when asking for it again fails; the one before it does not.
  const failure = graph.error ?? (unknownScope ? null : element.error);
  const keeps = drawn !== undefined && !stale;

  const canvas = () => {
    if (nothingAsked) {
      return (
        <Stack gap={4} align="center">
          <EmptyState
            icon={IconTopologyStar3}
            label={filters.emptied.map((list) => t(EMPTIED[list])).join(" ")}
          />
          <Button variant="default" size="xs" onClick={filters.reset}>
            {t("graph.filter.reset")}
          </Button>
        </Stack>
      );
    }
    if (failure && !keeps) return <LoadFailure error={failure} />;
    if (!drawn || unwanted) return <LoadingBlock mih={200} />;
    if (tooManyFiles) {
      return (
        <GraphPackageChoice
          revisionId={revision.id}
          files={graph.data!.totalNodes}
          inModule={scopeId !== undefined}
          test={values.test}
          onChoose={(packageId) => goTo(packageId, "FILE")}
          onDrawAnyway={() => setDrawnAnyway(view)}
        />
      );
    }
    if (drawn.nodes.length === 0) {
      // Libraries and test code are off from the start, and the line above offers them: only a filter the reader set
      // makes an empty picture the filters' doing.
      if (!narrowed) return <EmptyState icon={IconTopologyStar3} label={t("graph.state.nothingHere")} />;
      return (
        <Stack gap={4} align="center">
          <EmptyState
            icon={IconTopologyStar3}
            label={t("graph.state.allHidden", { filters: hiding.join(", ") })}
          />
          <Button variant="default" size="xs" onClick={filters.showEverything}>
            {t("graph.filter.everything")}
          </Button>
        </Stack>
      );
    }
    return (
      <PictureFrame stale={stale}>
        {measure !== null && <NothingMarked measure={measure} nodes={drawn.nodes} revision={facts.data} />}
        <GraphMarkContext.Provider value={measure}>
          <DependencyGraph
            key={`${graph.data!.level} ${graph.data!.scopeId}`}
            nodes={drawn.nodes}
            edges={drawn.edges}
            selection={selection}
            onSelectionChange={select}
            onOpenNode={openNode}
          />
        </GraphMarkContext.Provider>
      </PictureFrame>
    );
  };

  return (
    <Stack gap="xs" flex={1}>
      {scope.notice && (
        <Alert variant="light" color="gray" withCloseButton onClose={scope.dismissNotice}>
          {scope.notice === "revision" ? t("graph.notice.revision") : t("graph.notice.element")}
        </Alert>
      )}
      <FilterPanel
        activeFilterCount={filters.activeFilterCount}
        storageKey="graph"
        beside={
          <ScopeBar
            trailRef={trailRef}
            scoped={scopeId !== undefined}
            element={scopeElement}
            level={level}
            levels={levels}
            onMove={goTo}
            onLevel={(next) => scope.show(scopeId, next)}
            mark={mark}
            onMark={setMark}
          />
        }
      >
        <GraphFilters filters={filters} kinds={dependencyKinds} />
      </FilterPanel>
      {graph.data && !nothingAsked && !unwanted && (
        <Box opacity={staleOpacity(stale)}>
          <GraphCompleteness
            graph={graph.data}
            revision={facts.data}
            note={noEdges}
            librariesOff={values.external === false}
            testsOff={values.test === false}
            onShowLeftOut={filters.showLeftOut}
            drawn={!tooManyFiles}
          />
        </Box>
      )}
      {failure && keeps && !nothingAsked && <LoadFailure error={failure} />}
      {canvas()}
      {open?.type === "node" && (
        <ElementDrawer
          revisionId={revision.id}
          elementId={Number(open.id)}
          onClose={close}
          onOpenElement={openElement}
        />
      )}
      {edge && (
        <DependencyDrawer
          key={`${edge.sourceId} ${edge.targetId}`}
          revisionId={revision.id}
          level={graph.data!.level}
          // The scope of the picture the edge is on, which may still be the one before the address's.
          scopeId={graph.data!.scopeId}
          source={end(edge.sourceId)!}
          target={end(edge.targetId)!}
          counts={edge.counts}
          filters={{ category: values.category, kind: values.kind, certainty: values.certainty, test: values.test }}
          kindLabels={kindLabels}
          onClose={close}
          onOpenElement={openElement}
        />
      )}
    </Stack>
  );
}
