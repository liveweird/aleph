import { lazy, Suspense, useId, useState } from "react";
import { Button, Stack, Table, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { ScoreSpread } from "../api/revisions";
import { formatCount } from "../utils/format";
import { scoreBuckets } from "../utils/scoreBuckets";
import DataTable from "./DataTable";
import Facts from "./Facts";
import LoadingBlock from "./LoadingBlock";

const ScoreHistogram = lazy(() => import("./ScoreHistogram"));

/**
 * How the scores of the functions are spread: the points that place one function, the chart and its numbers. The highest
 * score is not said here: it belongs to the function named above, with the part of it in lambdas.
 */
export default function ScoreSpreadView({ spread }: { spread: ScoreSpread }) {
  const { t, i18n } = useTranslation();
  const [shown, setShown] = useState(false);
  const tableId = useId();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const bars = scoreBuckets(spread).map(({ from, to, functions }) => {
    let range = `≥ ${count(from)}`;
    if (to !== undefined) range = to === from ? count(from) : `${count(from)}–${count(to)}`;
    return { range, functions };
  });
  const points = { median: count(spread.median), p98: count(spread.p98) };

  return (
    <Stack gap="sm">
      <Text size="sm">{t("measures.spread.population", { value: count(spread.callables) })}</Text>
      <Facts
        cols={{ base: 1, xs: 3 }}
        items={[
          { label: t("measures.spread.median"), value: points.median, hint: t("measures.spread.medianHint") },
          { label: t("measures.spread.p90"), value: count(spread.p90), hint: t("measures.spread.p90Hint") },
          { label: t("measures.spread.p98"), value: points.p98, hint: t("measures.spread.p98Hint") },
        ]}
      />
      <Suspense fallback={<LoadingBlock mih={240} />}>
        <ScoreHistogram bars={bars} label={t("measures.spread.chart", points)} />
      </Suspense>
      <Button
        variant="default"
        size="compact-sm"
        style={{ alignSelf: "flex-start" }}
        aria-expanded={shown}
        aria-controls={shown ? tableId : undefined}
        onClick={() => setShown(!shown)}
      >
        {t("measures.spread.show")}
      </Button>
      {shown && (
        <DataTable id={tableId} label={t("measures.spread.table")} maw={320}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t("measures.spread.score")}</Table.Th>
              <Table.Th ta="right">{t("measures.spread.functions")}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {bars.map((bar) => (
              <Table.Tr key={bar.range}>
                <Table.Td>{bar.range}</Table.Td>
                <Table.Td ta="right">{count(bar.functions)}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </DataTable>
      )}
    </Stack>
  );
}
