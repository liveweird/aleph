import { useId, useState } from "react";
import { Alert, Box, Button, Group, Stack, Switch, Text } from "@mantine/core";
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

/** A switch that shows a part of the answer, with how many of it stay out while it is off. */
function ShownSwitch({
  label,
  leftOut,
  checked,
  onChange,
}: {
  label: string;
  leftOut: number;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const { t, i18n } = useTranslation();
  const id = useId();
  return (
    <Stack gap={2}>
      <Switch
        size="xs"
        label={label}
        checked={checked}
        aria-describedby={leftOut > 0 ? id : undefined}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      {leftOut > 0 && (
        // Beside the switch and not in its label, which would make the count a part of its name.
        <Text id={id} size="xs" c="dimmed">
          {t("query.leftOut", { value: formatCount(leftOut, i18n.resolvedLanguage) })}
        </Text>
      )}
    </Stack>
  );
}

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
  // The panel over the list can switch libraries too. Adjusted while rendering, so that no page past the end is asked for.
  const [seen, setSeen] = useState(external);
  if (seen !== external) {
    setSeen(external);
    setPage(1);
  }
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
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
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
          // The counts are of the answer they came with, which is not the one the switches ask for after a refusal.
          leftOut={error ? 0 : hidden.test}
          checked={test}
          onChange={(checked) => first(() => setTest(checked))}
        />
        <ShownSwitch
          label={t("graph.filter.external")}
          leftOut={error ? 0 : hidden.external}
          checked={external}
          onChange={(checked) => first(() => setExternal(checked))}
        />
      </Group>
      {refusal}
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
