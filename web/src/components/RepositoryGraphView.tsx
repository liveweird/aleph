import { useEffect, useMemo, useState, type ReactNode, type Ref } from "react";
import { Alert, Box, Button, Group, SegmentedControl, Stack, Text } from "@mantine/core";
import { IconTopologyStar3 } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigationType } from "react-router-dom";
import { getGraph, type ElementDetail, type ElementRef, type Graph, type Level } from "../api/graph";
import type { RepositoryResponse } from "../api/repositories";
import { useFocusAfterMove } from "../hooks/useFocusAfterMove";
import { useGraphFilterState } from "../hooks/useGraphFilterState";
import { useGraphKinds } from "../hooks/useGraphKinds";
import { useGraphMark, type GraphMarkChoice } from "../hooks/useGraphMark";
import { GraphMarkContext } from "../hooks/useGraphNodeEvents";
import { useGraphPanel } from "../hooks/useGraphPanel";
import { useGraphScope } from "../hooks/useGraphScope";
import { useShownInAddress } from "../hooks/useShownExternal";
import { useRevision } from "../hooks/useRevision";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { useScopeElement } from "../hooks/useScopeElement";
import { LARGE_GRAPH_NODES } from "../utils/graphLayout";
import { drillLevel, graphData, LEVEL_LABELS, levelsInside } from "../utils/graphScope";
import { loadErrorMessage } from "../utils/saveError";
import DependencyGraph from "./DependencyGraph";
import EmptyState from "./EmptyState";
import FilterPanel from "./FilterPanel";
import GraphCompleteness from "./GraphCompleteness";
import GraphFilters from "./GraphFilters";
import GraphMarkSelect from "./GraphMarkSelect";
import GraphPackageChoice from "./GraphPackageChoice";
import GraphPanels from "./GraphPanels";
import GraphPicture, { EmptiedPicture, NothingMarked, STALE_OPACITY } from "./GraphPicture";
import GraphViewSwitch from "./GraphViewSwitch";
import LoadingBlock from "./LoadingBlock";
import ScopeBreadcrumbs from "./ScopeBreadcrumbs";

/** More files than this, outside one package, cannot be read in one picture: a package is chosen first. */
const FILES_AT_ONCE = 100;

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
  viewSwitch,
}: {
  trailRef: Ref<HTMLDivElement>;
  scoped: boolean;
  /** The scope's element, once it is known. */
  element?: ElementDetail;
  level?: Level;
  levels: Level[];
  onMove: (scopeId: number | undefined, level: Level) => void;
  onLevel: (level: Level) => void;
  mark: GraphMarkChoice;
  onMark: (mark: GraphMarkChoice) => void;
  viewSwitch: ReactNode;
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
      {/* Narrower than this the switch and the controls go to the next line, not the names into a column. */}
      <Box flex="1 1 10rem" miw={0} ref={trailRef}>
        <ScopeBreadcrumbs scoped={scoped} path={element ? [...element.ancestors, element] : []} onOpen={open} />
      </Box>
      {viewSwitch}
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
        <GraphMarkSelect mark={mark} onMark={onMark} />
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

/** Whether [graph] has elements and nothing between them, and what to say then. */
const edgeless = (graph: Graph | undefined) => graph !== undefined && graph.nodes.length > 0 && graph.edges.length === 0;
const FILTERED_OUT = "graph.completeness.filteredOut";
const NO_DEPENDENCIES = "graph.completeness.noDependencies";
/** Where the references of some files were not read, none that was found is not none. */
const NONE_FOUND = "graph.completeness.noneFound";

/** Whether [graph] is a file picture too large to read that nobody asked to have drawn. */
function unreadUnasked(graph: Graph | undefined, revisionId: number, drawnAnyway: string | null): boolean {
  if (graph?.level !== "FILE" || graph.totalNodes <= FILES_AT_ONCE) return false;
  return drawnAnyway !== `${revisionId} FILE ${graph.scopeId}`;
}

/** The graph of one revision: its scope and filters, what it leaves out, the canvas and the panels. */
export default function RepositoryGraphView({
  revision,
  queryToggle,
  queryPanel,
}: {
  revision: NonNullable<RepositoryResponse["currentRevision"]>;
  /** The section that asks with a query: its toggle, for the row above the picture, and what it opens. */
  queryToggle: ReactNode;
  queryPanel: ReactNode;
}) {
  const { t } = useTranslation();
  // Before the scope, whose own correction of the address has to hold where both move at once.
  useShownInAddress();
  const scope = useGraphScope(revision.id);
  const { scopeId, lose, correct } = scope;
  // Said by the page that left a query to open an element: the keyboard's place goes with it.
  // Only as the move is made: the state stays with the entry, which a reload or Back comes to again.
  const arrivedNow = useNavigationType() === "PUSH";
  const moved = (useLocation().state as { moved?: boolean } | null)?.moved === true && arrivedNow;
  const { trailRef, moveTo } = useFocusAfterMove(scopeId, moved);
  /** A move made from the page itself, which takes the focus along. */
  const goTo = (to: number | undefined, at: Level) => {
    moveTo(to);
    scope.show(to, at);
  };
  // Asked for what the graph cannot say: whether dependencies were looked for at all, and in which files they were not.
  const facts = useRevision(revision.id);

  const { mark, setMark, measure } = useGraphMark();

  const { dependencyKinds, kindIds, kindLabels, isLoading: kindsLoading } = useGraphKinds();
  const filters = useGraphFilterState("graph", kindIds, kindsLoading);

  const { element: scopeElement, error: scopeError } = useScopeElement(revision.id, scopeId, lose);

  // The levels inside the scope are known once its element is: until then there is none to ask for, and a level it
  // does not allow is replaced.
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
  const { selection, open, select, close, openElement } = useGraphPanel(view);

  const openNode = (id: string) => {
    const node = drawn!.nodes.find((n) => n.id === id)!;
    // A neighbour outside the scope is at the scope's own level: it takes the scope's place.
    const next = node.context ? level! : drillLevel(node.category);
    if (next !== null) goTo(Number(id), next);
  };

  const { values } = filters;
  const narrowed = Boolean(values.category ?? values.kind ?? values.certainty);
  const hiding = [
    ...(narrowed ? [t("graph.state.hiding.dependencies")] : []),
    ...(values.external === false ? [t("graph.state.hiding.external")] : []),
    ...(values.test === false ? [t("graph.state.hiding.test")] : []),
  ];
  const nothing = (facts.data?.files.withoutReferences ?? 0) > 0 ? NONE_FOUND : NO_DEPENDENCIES;
  const noEdges = edgeless(graph.data) ? t(narrowed ? FILTERED_OUT : nothing) : undefined;

  // A picture of what the address says stays when asking for it again fails; the one before it does not.
  const failure = graph.error ?? scopeError;
  const keeps = drawn !== undefined && !stale;

  const canvas = () => {
    if (nothingAsked) return <EmptiedPicture filters={filters} />;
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
      if (!narrowed) {
        // Inside test code or a library every element is one too: with its switch off there is nothing, and the way to
        // see it is offered where the reader looks.
        const insideTests = scopeElement?.test === true && values.test === false;
        const insideLibrary = scopeElement?.external === true && values.external === false;
        return (
          <Stack gap={4} align="center">
            <EmptyState icon={IconTopologyStar3} label={t("graph.state.nothingHere")} />
            {(insideTests || insideLibrary) && (
              <Button
                variant="default"
                size="xs"
                onClick={() => filters.showLeftOut({ test: insideTests, external: !insideTests })}
              >
                {t(insideTests ? "graph.completeness.showTests" : "graph.completeness.showLibraries")}
              </Button>
            )}
          </Stack>
        );
      }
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
      <GraphPicture stale={stale}>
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
      </GraphPicture>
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
          <>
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
              viewSwitch={<GraphViewSwitch view="dependencies" onLook={scope.look} />}
            />
            {queryToggle}
          </>
        }
      >
        <GraphFilters filters={filters} kinds={dependencyKinds} />
      </FilterPanel>
      {queryPanel}
      {graph.data && !nothingAsked && !unwanted && (
        <Box opacity={stale ? STALE_OPACITY : undefined}>
          <GraphCompleteness
            graph={graph.data}
            revision={facts.data}
            note={noEdges}
            librariesOff={values.external === false}
            testsOff={values.test === false}
            onShowLeftOut={() =>
              filters.showLeftOut({ test: values.test === false, external: values.external === false })
            }
            drawn={!tooManyFiles}
          />
        </Box>
      )}
      {failure && keeps && !nothingAsked && <LoadFailure error={failure} />}
      {canvas()}
      <GraphPanels
        revisionId={revision.id}
        open={open}
        nodes={drawn?.nodes ?? []}
        edges={drawn?.edges ?? []}
        kindLabels={kindLabels}
        places={
          // The scope of the picture the line is on, which may still be the one before the address's.
          graph.data && {
            level: graph.data.level,
            scopeId: graph.data.scopeId,
            filters: { category: values.category, kind: values.kind, certainty: values.certainty, test: values.test },
          }
        }
        onClose={close}
        onOpenElement={openElement}
      />
    </Stack>
  );
}
