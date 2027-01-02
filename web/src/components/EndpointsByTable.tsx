import { useMemo } from "react";
import { Anchor, Box, Flex, Paper, Stack, Text, Title, VisuallyHidden } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { EndpointSummary, EndpointTable } from "../api/endpoints";
import { endpointsOfTable, tableMatrix, type Leads } from "../utils/endpoints";
import { formatCount } from "../utils/format";
import { revealHidden } from "../utils/hiddenText";
import EndpointsOfTablePanel, { type Looked } from "./EndpointsOfTablePanel";
import { TableMarksLegend } from "./EndpointsLegend";
import EndpointTableMatrix from "./EndpointTableMatrix";
import classes from "./Tables.module.css";

/**
 * The picture by table: which endpoints lead to each table, by the first part of their paths, with the panel of the
 * chosen table beside it. It counts the endpoints that the filters let through, and says where that is not all.
 */
export default function EndpointsByTable({
  repositoryId,
  revisionId,
  listed,
  total,
  filtered,
  looked,
  leads,
  tables,
  holders,
  modules,
  grouped,
  tableId,
  onChooseTable,
  onPickPart,
  onChooseEndpoint,
  onShowAll,
  onOpen,
}: {
  repositoryId: number;
  revisionId: number;
  /** The endpoints that the filters let through. */
  listed: EndpointSummary[];
  /** All that the answer lists. */
  total: number;
  filtered: boolean;
  /** What the panel of a table may say where it finds no endpoint. */
  looked: Looked;
  leads: Leads;
  tables: EndpointTable[];
  holders: Map<number, string>;
  modules: Map<number, string>;
  grouped: boolean;
  /** The id in the address, which may name a table that is not listed. */
  tableId: number | undefined;
  onChooseTable: (tableId: number) => void;
  onPickPart: (part: string) => void;
  onChooseEndpoint: (endpointId: number) => void;
  onShowAll: () => void;
  onOpen: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const matrix = useMemo(() => tableMatrix(listed, leads, tables), [listed, leads, tables]);
  const table = tables.find((one) => one.id === tableId);
  const found = useMemo(
    () =>
      table && {
        WRITES: endpointsOfTable(listed, leads, table.id, "WRITES"),
        READS: endpointsOfTable(listed, leads, table.id, "READS"),
      },
    [listed, leads, table],
  );
  const notes = [
    filtered && t("endpoints.tables.filtered", { value: count(listed.length), total: count(total) }),
    listed.some((one) => !one.followed || one.cut) && t("endpoints.tables.partial"),
  ].filter((note): note is string => typeof note === "string");

  return (
    <Flex direction={{ base: "column", lg: "row" }} align={{ base: "stretch", lg: "flex-start" }} gap="md">
      <VisuallyHidden role="status">
        {table ? t("endpoints.ofTable.chosen", { name: revealHidden(table.name) }) : ""}
      </VisuallyHidden>
      <Paper component="section" withBorder radius="md" p="sm" flex="1 1 auto" miw={0} aria-labelledby="endpoints-tables">
        <Stack gap="xs">
          <Title order={3} size="h5" id="endpoints-tables" tabIndex={-1}>
            {t("endpoints.tables.title")}
          </Title>
          <Text size="sm" c="dimmed">
            {t("endpoints.tables.about")}
          </Text>
          <TableMarksLegend />
          {notes.map((note) => (
            <Text key={note} size="sm">
              {note}
            </Text>
          ))}
          {listed.length === 0 ? (
            <Text size="sm">
              {t("endpoints.filter.none")}{" "}
              <Anchor component="button" type="button" size="sm" underline="always" onClick={onShowAll}>
                {t("endpoints.filter.clear")}
              </Anchor>
            </Text>
          ) : (
            <EndpointTableMatrix
              matrix={matrix}
              holders={holders}
              chosenId={tableId}
              onChoose={onChooseTable}
              onPickPart={onPickPart}
            />
          )}
        </Stack>
      </Paper>
      <Box component="aside" className={classes.aside} aria-label={t("endpoints.ofTable.label")}>
        <Paper withBorder radius="md" p="sm">
          <EndpointsOfTablePanel
            repositoryId={repositoryId}
            revisionId={revisionId}
            table={table}
            holder={table && holders.get(table.id)}
            asked={tableId !== undefined}
            found={found}
            looked={looked}
            notes={notes}
            modules={modules}
            grouped={grouped}
            onChoose={onChooseEndpoint}
            onOpen={onOpen}
          />
        </Paper>
      </Box>
    </Flex>
  );
}
