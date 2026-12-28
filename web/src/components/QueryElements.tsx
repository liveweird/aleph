import { useEffect, useId } from "react";
import { Alert, Button, Group, Stack, Switch, Text } from "@mantine/core";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { IconListSearch } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { ApiError } from "../api/http";
import { queryElements, queryElementsKey } from "../api/queries";
import type { BudgetWait } from "../hooks/useBudgetWait";
import { useElementOrder } from "../hooks/useElementOrder";
import type { ElementSelection } from "../hooks/useElementSelection";
import { queryCheckOptions } from "../hooks/useQueryCheck";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { isBoolean, useStoredState } from "../hooks/useStoredState";
import { formatCount } from "../utils/format";
import { queryRefusal } from "../utils/queryRefusal";
import ElementTable from "./ElementTable";
import EmptyState from "./EmptyState";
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
  const [external, setExternal] = useStoredState("query.external", false, isBoolean);
  const { revision, measured, order, sortParam, awaits, sortField, setSort, page, setPage, pageSize, setPageSize } =
    useElementOrder(revisionId, []);
  const { data: check, isError: checkFailed } = useQuery(queryCheckOptions(query));
  const { data, error, errorUpdatedAt } = useQuery({
    queryKey: [...queryElementsKey(revisionId, query), page, pageSize, sortParam, external, test],
    queryFn: () =>
      queryElements(revisionId, query, {
        page,
        pageSize,
        sort: sortParam,
        external: external ? undefined : false,
        test: test ? undefined : false,
      }),
    enabled: !awaits,
    placeholderData: keepPreviousData,
    // A revision does not change, and each request takes of the user's query time: nothing is asked again by itself,
    // and nothing that was refused or failed is retried.
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    retryOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  useRevisionGone(error);

  const spent = queryRefusal(error) === "spent";
  const deadline = spent ? errorUpdatedAt + ((error as ApiError).retryAfter ?? 1) * 1000 : 0;
  const { wait } = budget;
  useEffect(() => {
    if (deadline) wait(deadline);
  }, [deadline, wait]);

  // A change that sends the list to its first page does so at once, or the old page would be asked for first.
  const first = (change: () => void) => {
    change();
    setPage(1);
  };
  const withoutReferences = revision.data?.files.withoutReferences ?? 0;
  const items = data?.items ?? [];
  const hidden = { test: data?.leftOut.test ?? 0, external: data?.leftOut.external ?? 0 };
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
      </Stack>
    ) : (
      <EmptyState icon={IconListSearch} label={t("query.empty")} />
    );

  return (
    <>
      <Text size="sm">{t("query.chooses")}</Text>
      <Group gap="lg" align="flex-start">
        <ShownSwitch
          label={t("graph.filter.test")}
          leftOut={hidden.test}
          checked={test}
          onChange={(checked) => first(() => setTest(checked))}
        />
        <ShownSwitch
          label={t("graph.filter.external")}
          leftOut={hidden.external}
          checked={external}
          onChange={(checked) => first(() => setExternal(checked))}
        />
      </Group>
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
      <QueryNotices
        check={check}
        revision={revision.data}
        measured={measured}
        found={data?.total ?? 0}
        elements={items}
      />
      {selection.stale && (
        <Alert color="gray" variant="light">
          {t("elements.reindexed")}
        </Alert>
      )}
      {error && <QueryRefusalAlert error={error} deadline={deadline} budget={budget} />}
      <ElementTable
        elements={data?.items}
        failed={Boolean(error)}
        loading={!data || revision.isPending}
        empty={nothing}
        measured={measured}
        order={order}
        onSort={(field, dir) => first(() => setSort(field, dir))}
        reach
        revision={revision.data}
        onOpen={selection.open}
      />
      <PaginationBar
        total={data?.total ?? 0}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
    </>
  );
}
