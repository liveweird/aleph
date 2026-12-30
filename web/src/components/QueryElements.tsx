import { Alert, Box, Button, Group, Stack } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { IconListSearch } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { queryAnswerKey, queryElements } from "../api/queries";
import type { BudgetWait } from "../hooks/useBudgetWait";
import { useElementOrder } from "../hooks/useElementOrder";
import type { ElementSelection } from "../hooks/useElementSelection";
import { useQueryAnswer } from "../hooks/useQueryAnswer";
import { queryCheckOptions } from "../hooks/useQueryCheck";
import { useQueryNotes } from "../hooks/useQueryNotes";
import { useFirstPageOn } from "../hooks/useFirstPageOn";
import { usePeriod } from "../hooks/usePeriod";
import { useShownExternal } from "../hooks/useShownExternal";
import { isBoolean, useStoredState } from "../hooks/useStoredState";
import { formatCount } from "../utils/format";
import AnswerStatus from "./AnswerStatus";
import ElementTable from "./ElementTable";
import EmptyState from "./EmptyState";
import { STALE_OPACITY } from "./GraphPicture";
import LoadingBlock from "./LoadingBlock";
import MeasuresNotices from "./MeasuresNotices";
import PaginationBar from "./PaginationBar";
import QueryNotices from "./QueryNotices";
import QueryRefusalAlert from "./QueryRefusalAlert";
import ShownSwitch from "./ShownSwitch";
import WholeHistoryNote from "./WholeHistoryNote";

/**
 * The element list while a query chooses its elements: the two switches that decide what of the answer is shown, what
 * the answer has to be read with, and the list's own table. Keyed by revision and query, so that nothing of another
 * answer stays.
 */
export default function QueryElements({
  revisionId,
  query,
  selection,
  budget,
}: {
  revisionId: number;
  query: string;
  selection: ElementSelection;
  budget: BudgetWait;
}) {
  const { t, i18n } = useTranslation();
  // Test code and libraries start switched off, as in the graph.
  const [test, setTest] = useStoredState("query.test", false, isBoolean);
  const [external, setExternal] = useShownExternal();
  const { revision, measured, order, sortParam, awaits, sortField, setSort, page, setPage, pageSize, setPageSize } =
    useElementOrder(revisionId, []);
  // The panel over the list can switch libraries too. A query reads the whole history, so a period changes nothing of
  // the answer; the list starts again all the same, as the filtered one does.
  const { key: periodKey } = usePeriod();
  useFirstPageOn(`${external} ${periodKey.join()}`, setPage);
  const { data: check, isError: checkFailed } = useQuery(queryCheckOptions(query));
  const { data, error, deadline, stale, previous, answered, invalid } = useQueryAnswer({
    queryKey: [...queryAnswerKey(revisionId, query), "elements", page, pageSize, sortParam, external, test],
    queryFn: () =>
      queryElements(revisionId, query, {
        page,
        pageSize,
        sort: sortParam,
        external: external ? undefined : false,
        test: test ? undefined : false,
      }),
    enabled: !awaits,
    budget,
  });
  const notes = useQueryNotes(check, revision.data, measured, data?.total ?? 0, data?.items ?? []);

  // A change that sends the list to its first page does so at once, or the old page would be asked for first.
  const first = (change: () => void) => {
    change();
    setPage(1);
  };
  const refusal = error && (
    <QueryRefusalAlert error={error} deadline={deadline} budget={budget} previous={previous} />
  );
  const hidden = data?.leftOut ?? { test: 0, external: 0 };
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  // The counts are of the answer they came with, which is not the one the switches ask for after a refusal.
  const leftOut = (value: number) => (error || value === 0 ? undefined : t("query.leftOut", { value: count(value) }));
  const status = (
    <AnswerStatus
      total={error ? undefined : data?.total}
      hidden={hidden.test + hidden.external > 0}
      hint={t("query.listHint")}
    />
  );
  // A query that is wrong in itself has its explanation and nothing else. Any other refusal keeps what can change the
  // request, which stays where it is so that the focus does not move.
  if (!answered || invalid) {
    return (
      <>
        {status}
        {invalid ? refusal : <LoadingBlock />}
      </>
    );
  }

  const withoutReferences = revision.data?.files.withoutReferences ?? 0;
  const nothing =
    hidden.test + hidden.external > 0 ? (
      <Stack align="center" gap={0} pb="md">
        <EmptyState icon={IconListSearch} label={t("query.emptyHidden")} />
        <Button
          variant="default"
          size="xs"
          onClick={() =>
            first(() => {
              if (hidden.test > 0) setTest(true);
              if (hidden.external > 0) setExternal(true);
            })
          }
        >
          {t("query.showHidden")}
        </Button>
        {stale && <LoadingBlock py="xs" />}
      </Stack>
    ) : (
      <EmptyState icon={IconListSearch} label={t("query.empty")} />
    );

  return (
    <>
      {status}
      <Group gap="lg" align="flex-start">
        <ShownSwitch
          label={t("graph.filter.test")}
          leftOut={leftOut(hidden.test)}
          checked={test}
          onChange={(checked) => first(() => setTest(checked))}
        />
        <ShownSwitch
          label={t("graph.filter.external")}
          leftOut={leftOut(hidden.external)}
          checked={external}
          onChange={(checked) => first(() => setExternal(checked))}
        />
      </Group>
      {refusal}
      <WholeHistoryNote />
      {revision.data && revision.data.elements === undefined && (
        <Alert color="gray" variant="light">
          {t("indexing.overview.elementsNotComputed")}
        </Alert>
      )}
      {withoutReferences > 0 && (
        <Alert color="gray" variant="light">
          {t("elements.withoutReferences", { value: count(withoutReferences) })}
        </Alert>
      )}
      {revision.data && (
        <MeasuresNotices revision={revision.data} measured={measured} byScore={sortField === "cognitive"} containers />
      )}
      {checkFailed && (
        <Alert color="gray" variant="light">
          {t("query.checkFailed")}
        </Alert>
      )}
      {data && <QueryNotices {...notes} />}
      {selection.stale && (
        <Alert color="gray" variant="light">
          {t("elements.reindexed")}
        </Alert>
      )}
      <Box opacity={previous ? STALE_OPACITY : undefined}>
        <ElementTable
          elements={data?.items}
          // Without an earlier answer the headers stand alone, as what can change the order.
          failed={!data && error !== null}
          loading={!data || revision.isPending}
          empty={nothing}
          measured={measured}
          order={order}
          onSort={(field, dir) => first(() => setSort(field, dir))}
          reach
          revision={revision.data}
          onOpen={selection.open}
        />
      </Box>
      <PaginationBar
        total={data?.total}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
    </>
  );
}
