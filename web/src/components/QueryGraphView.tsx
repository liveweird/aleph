import { useMemo, type ReactNode } from "react";
import { Box, Button, Group, Stack } from "@mantine/core";
import { IconTopologyStar3 } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { queryAnswerKey, queryGraph } from "../api/queries";
import type { RepositoryResponse } from "../api/repositories";
import type { BudgetWait } from "../hooks/useBudgetWait";
import { useGraphFilterState } from "../hooks/useGraphFilterState";
import { useGraphKinds } from "../hooks/useGraphKinds";
import { useGraphMark } from "../hooks/useGraphMark";
import { GraphMarkContext } from "../hooks/useGraphNodeEvents";
import { useGraphPanel } from "../hooks/useGraphPanel";
import { usePeriod } from "../hooks/usePeriod";
import { useQueryAnswer } from "../hooks/useQueryAnswer";
import { queryCheckOptions } from "../hooks/useQueryCheck";
import { useRevision } from "../hooks/useRevision";
import { useShownInAddress } from "../hooks/useShownExternal";
import { answerFrames, mayHoldOne } from "../utils/queryFrames";
import { asksForCandidates } from "../utils/queryLanguage";
import { LARGE_GRAPH_NODES } from "../utils/graphLayout";
import { CERTAINTIES } from "../utils/graphModel";
import { drillLevel, graphData } from "../utils/graphScope";
import AnswerStatus from "./AnswerStatus";
import DependencyGraph from "./DependencyGraph";
import EmptyState from "./EmptyState";
import FilterPanel from "./FilterPanel";
import GraphFilters from "./GraphFilters";
import GraphMarkSelect from "./GraphMarkSelect";
import GraphPanels from "./GraphPanels";
import GraphPicture, { EmptiedPicture, NothingMarked, STALE_OPACITY } from "./GraphPicture";
import LoadingBlock from "./LoadingBlock";
import QueryGraphNotes from "./QueryGraphNotes";
import QueryRefusalAlert from "./QueryRefusalAlert";

/** The switch of test code of the list, so that both pages of a query show the same elements. */
const SHOWN = { test: "query.test" };

/**
 * A query follows candidates only where it asks for them, and so does its picture: otherwise "nothing calls it" would
 * show calls. The choice for queries that ask is kept apart, so that it hides nothing they asked for.
 */
const SURE_ONLY = { ...SHOWN, certainties: "query.hiddenCertainties", uncertain: ["CANDIDATE"] } as const;
const WITH_CANDIDATES = { ...SHOWN, certainties: "query.asked.hiddenCertainties", uncertain: [] } as const;

/** What the filters keep out of the lines: nothing, only the candidates, or more. */
function hiddenLines({ category, kind, certainty }: ReturnType<typeof useGraphFilterState>["values"]) {
  if (category ?? kind) return "more";
  if (!certainty) return "nothing";
  return certainty.length === CERTAINTIES.length - 1 && !certainty.includes("CANDIDATE") ? "candidates" : "more";
}

/**
 * The picture of what a query returns, drawn with the graph's canvas, filters and panels. The query chooses the
 * elements, so there is no scope and no level; opening an element's inside leaves the query. Keyed by revision and
 * query, so that nothing of another answer stays.
 */
export default function QueryGraphView({
  revision,
  query,
  budget,
  queryToggle,
  queryPanel,
}: {
  revision: NonNullable<RepositoryResponse["currentRevision"]>;
  query: string;
  budget: BudgetWait;
  queryToggle: ReactNode;
  queryPanel: ReactNode;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { keep } = usePeriod();
  const { pathname } = useLocation();
  useShownInAddress();
  const facts = useRevision(revision.id);
  const { data: check, isError: checkFailed } = useQuery(queryCheckOptions(query));
  const { mark, setMark, measure } = useGraphMark();
  const { dependencyKinds, kindIds, kindLabels, isLoading: kindsLoading } = useGraphKinds();
  const filters = useGraphFilterState("graph", kindIds, kindsLoading, asksForCandidates(query) ? WITH_CANDIDATES : SURE_ONLY);
  const { values } = filters;
  const nothingAsked = filters.emptied.length > 0;
  const hides = hiddenLines(values);
  const { data, error, deadline, stale, previous, invalid } = useQueryAnswer({
    queryKey: [...queryAnswerKey(revision.id, query), "graph", values],
    queryFn: () => queryGraph(revision.id, query, { ...values, limit: LARGE_GRAPH_NODES }),
    enabled: filters.ready && !nothingAsked,
    budget,
  });

  const anonymous = t("graph.anonymous");
  const drawn = useMemo(() => {
    if (!data) return undefined;
    const plain = graphData(data, kindLabels, anonymous);
    return { nodes: answerFrames(plain.nodes), edges: plain.edges, nested: mayHoldOne(plain.nodes) };
  }, [data, kindLabels, anonymous]);
  const { selection, open, select, close, openElement } = useGraphPanel("answer");

  /** Leaves the query for the graph of what is inside the element; Back returns to the query. */
  const openNode = (id: string) => {
    const level = drillLevel(drawn!.nodes.find((node) => node.id === id)!.category);
    if (level === null) return;
    const scope = new URLSearchParams({ revision: String(revision.id), level, scope: id });
    void navigate({ pathname, search: keep(`?${scope.toString()}`), hash: "" }, { state: { moved: true } });
  };

  const refusal = error && (
    <QueryRefusalAlert error={error} deadline={deadline} budget={budget} previous={previous} />
  );
  // A query that is wrong in itself has its explanation and nothing else. Any other refusal keeps the filters, which can
  // change the request, and the picture before it where there is one.
  if (invalid) {
    return (
      <Stack gap="xs">
        <Group justify="flex-end">{queryToggle}</Group>
        {queryPanel}
        {refusal}
      </Stack>
    );
  }

  const canvas = () => {
    if (nothingAsked) return <EmptiedPicture filters={filters} />;
    // No empty canvas that would pass for an answer.
    if (!drawn) return error ? null : <LoadingBlock mih={200} />;
    if (drawn.nodes.length === 0) {
      if (data!.leftOut.test + data!.leftOut.external === 0) {
        return <EmptyState icon={IconTopologyStar3} label={t("query.empty")} />;
      }
      return (
        <Stack gap={4} align="center">
          <EmptyState icon={IconTopologyStar3} label={t("query.emptyHidden")} />
          <Button
            variant="default"
            size="xs"
            onClick={() =>
              filters.showLeftOut({ test: data!.leftOut.test > 0, external: data!.leftOut.external > 0 })
            }
          >
            {t("query.showHidden")}
          </Button>
          {stale && <LoadingBlock py="xs" />}
        </Stack>
      );
    }
    return (
      <GraphPicture stale={stale} faded={previous}>
        {measure !== null && <NothingMarked measure={measure} nodes={drawn.nodes} revision={facts.data} />}
        <GraphMarkContext.Provider value={measure}>
          <DependencyGraph
            answer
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
      <FilterPanel
        activeFilterCount={filters.activeFilterCount}
        storageKey="graph"
        beside={
          <>
            <Box flex={1} miw={0}>
              <AnswerStatus
                total={error || nothingAsked ? undefined : data?.totalNodes}
                hidden={data !== undefined && data.leftOut.test + data.leftOut.external > 0}
                strong
              />
            </Box>
            <Group gap={8}>
              <GraphMarkSelect mark={mark} onMark={setMark} />
            </Group>
            {queryToggle}
          </>
        }
      >
        <GraphFilters filters={filters} kinds={dependencyKinds} />
      </FilterPanel>
      {queryPanel}
      {refusal}
      {data && !nothingAsked && (
        <Box opacity={stale || previous ? STALE_OPACITY : undefined}>
          <QueryGraphNotes
            graph={data}
            revision={facts.data}
            check={check}
            checkFailed={checkFailed}
            hides={hides}
            nested={drawn!.nested}
            onShowLeftOut={filters.showLeftOut}
          />
        </Box>
      )}
      {canvas()}
      <GraphPanels
        revisionId={revision.id}
        open={open}
        nodes={drawn?.nodes ?? []}
        edges={drawn?.edges ?? []}
        kindLabels={kindLabels}
        onClose={close}
        onOpenElement={openElement}
      />
    </Stack>
  );
}
