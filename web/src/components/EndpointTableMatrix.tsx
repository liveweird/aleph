import { memo, useLayoutEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Anchor, Box, Group, Pagination, Stack, Table, Text, VisuallyHidden } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { useTranslation } from "react-i18next";
import { useEndpointUseWords } from "../hooks/useEndpointUseWords";
import { useOneTabStop } from "../hooks/useOneTabStop";
import type { TableMatrix, TableRow } from "../utils/endpoints";
import { formatCount } from "../utils/format";
import { revealHidden } from "../utils/hiddenText";
import { PAGER_CONTROL_NAMES } from "../utils/pager";
import {
  columnPage,
  columnsThatFit,
  matrixMove,
  summed,
  type ColumnPage,
  type Counts,
  type MatrixAxis,
} from "../utils/tables";
import CodeText from "./CodeText";
import DataTable from "./DataTable";
import own from "./Endpoints.module.css";
import TableName from "./TableName";
import classes from "./Tables.module.css";
import TableUseMark from "./TableUseMark";

type Words = ReturnType<typeof useEndpointUseWords>;

/**
 * The least the column of the names takes and what every other column takes, in rem. They are set on the matrix as its
 * style sheet's variables, and the columns of a page are counted with them.
 */
const WIDTHS = { names: 15, column: 2.125 };

/** One cell: the marks, the words for them, and both in its hint. */
function Cell({ counts, table, where, words }: { counts: Counts | undefined; table: string; where: string; words: Words }) {
  if (!counts) return <td />;
  const said = words(counts);
  return (
    <td title={`${table}\n${where}: ${said}`}>
      <TableUseMark counts={counts} />
      <VisuallyHidden>{said}</VisuallyHidden>
    </td>
  );
}

/** The cells of one table's row. Memoised plain cells, as on the tables page: choosing a table draws none again. */
const Cells = memo(function Cells({
  row,
  page,
  words,
  others,
  all,
}: {
  row: TableRow;
  page: ColumnPage<string>;
  words: Words;
  /** The head of the column of the rest. */
  others: string;
  /** How many endpoints lead to the table in all, as written, or that none does. */
  all: string;
}) {
  const name = revealHidden(row.table.name);
  return (
    <>
      {page.shown.map((section) => (
        <Cell key={section} counts={row.cells.get(section)} table={name} where={`/${revealHidden(section)}`} words={words} />
      ))}
      {page.pages > 1 && (
        <Cell counts={summed(page.hidden.flatMap((section) => row.cells.get(section) ?? []))} table={name} where={others} words={words} />
      )}
      {/* Stays in view, so that no row looks unused for what is on another page or past the edge. */}
      <td className={classes.rest}>
        <span className={own.total}>{all}</span>
      </td>
    </>
  );
});

/**
 * Which endpoints lead to each table: a row for each table and a column for each first part of the paths, and how many
 * endpoints in all. A page holds the columns that fit, with the rest summed, so that no row's marks are out of view. The
 * names are one stop for the Tab key, and the arrow keys move between them.
 */
export default function EndpointTableMatrix({
  matrix,
  holders,
  chosenId,
  onChoose,
  onPickPart,
}: {
  matrix: TableMatrix;
  holders: Map<number, string>;
  chosenId: number | undefined;
  onChoose: (tableId: number) => void;
  /** Shows the paths that have the part in them. */
  onPickPart: (part: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const words = useEndpointUseWords();
  const { root, onFocus } = useOneTabStop();
  const { ref: frame, width } = useElementSize<HTMLDivElement>();
  // Read before the first picture is painted; the observer's width comes a frame later.
  const [first, setFirst] = useState(0);
  useLayoutEffect(() => setFirst(root.current!.clientWidth), [root]);
  // The room of the frame, which does not depend on what is drawn in it.
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const size = columnsThatFit(width || first, matrix.sections.length, {
    names: WIDTHS.names * rem,
    column: WIDTHS.column * rem,
  });
  // The first column of the page asked for is kept, not its number: it stays on show when the width changes.
  const [from, setFrom] = useState(0);
  const page = useMemo(() => columnPage(matrix.sections, Math.floor(from / size) + 1, size), [matrix.sections, from, size]);
  const [fits, setFits] = useState(false);
  useLayoutEffect(() => {
    setFits(root.current!.querySelector("table")!.offsetWidth <= Math.ceil(width));
  }, [root, width, page, matrix]);
  const others = t("endpoints.tables.others", { count: page.hidden.length, value: count(page.hidden.length) });

  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const from = (event.target as HTMLElement).closest<HTMLElement>("[data-place]");
    const axis = from?.closest<HTMLElement>("[data-axis]")?.dataset.axis as MatrixAxis | undefined;
    if (!from || !axis) return;
    const along = (one: MatrixAxis) => [...root.current!.querySelectorAll<HTMLElement>(`[data-axis="${one}"] [data-place]`)];
    const places = { column: along("column"), row: along("row") };
    const next = matrixMove(event.key, axis, places[axis].indexOf(from), {
      column: places.column.length,
      row: places.row.length,
    });
    if (!next) return;
    event.preventDefault();
    const name = places[next.axis][next.index];
    name.focus();
    name.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  return (
    <Stack gap="xs" miw={0} ref={frame}>
      {page.pages > 1 && (
        <Group component="nav" aria-label={t("endpoints.tables.pager")} gap="xs">
          <Text size="xs" c="dimmed">
            {t("endpoints.tables.range", { first: count(page.first), last: count(page.last), total: count(matrix.sections.length) })}
          </Text>
          <Pagination
            size="xs"
            value={page.page}
            onChange={(next) => setFrom((next - 1) * size)}
            total={page.pages}
            siblings={0}
            withEdges
            getControlProps={(control) => ({ "aria-label": t(PAGER_CONTROL_NAMES[control]) })}
          />
        </Group>
      )}
      <Box
        ref={root}
        className={classes.viewport}
        style={{ "--row-head": `${WIDTHS.names}rem`, "--column": `${WIDTHS.column}rem` }}
        data-fits={fits || undefined}
        role="region"
        aria-label={t("endpoints.tables.region")}
        onFocus={onFocus}
        onKeyDown={move}
      >
        <DataTable label={t("endpoints.tables.label")} className={classes.matrix} verticalSpacing={0} horizontalSpacing={0}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th className={classes.corner}>
                <VisuallyHidden>{t("endpoints.tables.corner")}</VisuallyHidden>
              </Table.Th>
              {page.shown.map((section) => (
                <Table.Th key={section} scope="col" data-axis="column" ta="center">
                  <span className={classes.columnName}>
                    {section === "" ? (
                      "/"
                    ) : (
                      <Anchor
                        component="button"
                        type="button"
                        variant="name"
                        size="xs"
                        data-place=""
                        tabIndex={-1}
                        title={t("endpoints.tables.pick", { part: revealHidden(`/${section}`) })}
                        onClick={() => onPickPart(`/${section}`)}
                      >
                        <CodeText text={`/${section}`} />
                      </Anchor>
                    )}
                  </span>
                </Table.Th>
              ))}
              {page.pages > 1 && (
                <Table.Th scope="col" ta="center">
                  <span className={classes.columnName}>{others}</span>
                </Table.Th>
              )}
              <Table.Th scope="col" ta="center" className={classes.rest}>
                <span className={classes.columnName}>{t("endpoints.tables.all")}</span>
              </Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {matrix.rows.map((row) => {
              const chosen = row.table.id === chosenId;
              return (
                <Table.Tr key={row.table.id} data-chosen={chosen || undefined}>
                  <Table.Th scope="row" data-axis="row">
                    <TableName
                      table={row.table}
                      holder={holders.get(row.table.id)}
                      onOpen={onChoose}
                      current={chosen}
                      place={`table ${row.table.id}`}
                      breaks
                    />
                  </Table.Th>
                  <Cells row={row} page={page} words={words} others={others} all={row.all === 0 ? t("endpoints.tables.noEndpoint") : count(row.all)} />
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </DataTable>
      </Box>
    </Stack>
  );
}
