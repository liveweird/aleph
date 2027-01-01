import { memo, useLayoutEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Box, Group, Pagination, Stack, Table, Text, VisuallyHidden } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { useTranslation } from "react-i18next";
import type { TableSummary } from "../api/tables";
import { useOneTabStop } from "../hooks/useOneTabStop";
import { useUseWords } from "../hooks/useUseWords";
import { packageText, type Named } from "../utils/fileGroups";
import { formatCount } from "../utils/format";
import { revealHidden } from "../utils/hiddenText";
import { PAGER_CONTROL_NAMES } from "../utils/pager";
import {
  columnPage,
  matrixMove,
  summed,
  type ColumnPage,
  type Counts,
  type MatrixAxis,
  type TableGroup,
  type UsedBy,
} from "../utils/tables";
import DataTable from "./DataTable";
import PackageName from "./PackageName";
import TableName from "./TableName";
import classes from "./Tables.module.css";
import TableUseMark from "./TableUseMark";

type Words = ReturnType<typeof useUseWords>;

/** One cell: the marks, the words for them, and both numbers in its hint. */
function Cell({
  counts,
  own = false,
  table,
  where,
  also,
  words,
  className,
}: {
  counts: Counts | undefined;
  own?: boolean;
  table: string;
  where: string;
  /** What is said after the numbers. */
  also?: string;
  words: Words;
  className?: string;
}) {
  if (!counts) return <td data-own={own || undefined} className={className} />;
  const said = also === undefined ? words(counts) : `${words(counts)}, ${also}`;
  return (
    <td data-own={own || undefined} className={className} title={`${table}\n${where}: ${said}`}>
      <TableUseMark counts={counts} />
      <VisuallyHidden>{said}</VisuallyHidden>
    </td>
  );
}

/**
 * The cells of one table's row. They are memoised, and plain cells rather than the library's, which all draw again with
 * their table: choosing a table draws the matrix again, and thousands of cells must not go with it.
 */
const Cells = memo(function Cells({
  table,
  uses,
  page,
  names,
  words,
  others,
  ownAmong,
}: {
  table: TableSummary;
  uses: Map<number, Counts> | undefined;
  page: ColumnPage;
  names: Map<number, Named>;
  words: Words;
  /** The head of the column of the rest. */
  others: string;
  ownAmong: string;
}) {
  const name = revealHidden(table.name);
  // On another page, the table's own package is summed with the others: that sum is not all from outside.
  const own = page.hidden.includes(table.packageId);
  return (
    <>
      {page.shown.map((id) => (
        <Cell
          key={id}
          counts={uses?.get(id)}
          own={id === table.packageId}
          table={name}
          where={packageText(names.get(id)!, "full")}
          words={words}
        />
      ))}
      {page.pages > 1 && (
        <Cell
          counts={summed(page.hidden.flatMap((id) => uses?.get(id) ?? []))}
          own={own}
          also={own && uses?.has(table.packageId) ? ownAmong : undefined}
          table={name}
          where={others}
          words={words}
          className={classes.rest}
        />
      )}
    </>
  );
});

/**
 * Who uses the tables: a row for each table, under the package that declares it, and a column for each package that uses
 * one. Rows are never paged; columns are, with the rest summed in a last one, so that no row looks unused when it is
 * not. The names are one stop for the Tab key, and the arrow keys move between them.
 */
export default function TableUseMatrix({
  groups,
  columns,
  used,
  names,
  holders,
  chosenId,
  packageId,
  onChoose,
  onPickPackage,
  onOpen,
}: {
  groups: TableGroup[];
  /** Every package that uses a table, in the order of the columns. */
  columns: number[];
  used: UsedBy;
  names: Map<number, Named>;
  holders: Map<number, string>;
  chosenId: number | undefined;
  /** The package whose tables alone are listed. */
  packageId: number | undefined;
  onChoose: (tableId: number) => void;
  onPickPackage: (packageId: number) => void;
  onOpen: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const [asked, setAsked] = useState(1);
  const page = useMemo(() => columnPage(columns, asked), [columns, asked]);
  const words = useUseWords();
  const { root, onFocus } = useOneTabStop();
  // With room for every column the page scrolls, not a region of its own that hides most of the rows.
  const { ref: frame, width } = useElementSize<HTMLDivElement>();
  const [fits, setFits] = useState(false);
  useLayoutEffect(() => {
    setFits(root.current!.querySelector("table")!.offsetWidth <= width);
  }, [root, width, page, groups]);
  const others = t("tables.matrix.others", { count: page.hidden.length, value: count(page.hidden.length) });
  const text = (id: number) => packageText(names.get(id)!, "full");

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
    // Focusing leaves a name where it is if it is inside the region at all, under the column of the rest included.
    // Asked for here and not on every focus, which would move a name from under the pointer that presses it.
    name.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  const row = (table: TableSummary) => {
    const chosen = table.id === chosenId;
    return (
      <Table.Tr key={table.id} data-chosen={chosen || undefined}>
        <Table.Th scope="row" data-axis="row">
          <TableName
            table={table}
            holder={holders.get(table.id)}
            onOpen={onChoose}
            current={chosen}
            place={`table ${table.id}`}
          />
        </Table.Th>
        <Cells
          table={table}
          uses={used.get(table.id)}
          page={page}
          names={names}
          words={words}
          others={others}
          ownAmong={t("tables.matrix.ownAmong")}
        />
      </Table.Tr>
    );
  };

  return (
    <Stack gap="xs" miw={0} ref={frame}>
      {page.pages > 1 && (
        <Group component="nav" aria-label={t("tables.matrix.pager")} gap="xs">
          <Text size="xs" c="dimmed">
            {t("tables.matrix.range", { first: count(page.first), last: count(page.last), total: count(columns.length) })}
          </Text>
          <Pagination
            size="xs"
            value={page.page}
            onChange={setAsked}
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
        data-fits={fits || undefined}
        role="region"
        aria-label={t("tables.matrix.region")}
        onFocus={onFocus}
        onKeyDown={move}
      >
        <DataTable label={t("tables.matrix.label")} className={classes.matrix} verticalSpacing={0} horizontalSpacing={0}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th className={classes.corner}>
                <VisuallyHidden>{t("tables.matrix.corner")}</VisuallyHidden>
              </Table.Th>
              {page.shown.map((id) => (
                <Table.Th
                  key={id}
                  scope="col"
                  data-axis="column"
                  data-chosen={id === packageId || undefined}
                  title={text(id)}
                  ta="center"
                >
                  <span className={classes.columnName}>
                    <PackageName
                      named={names.get(id)!}
                      form="short"
                      leadsTo={{ id, onOpen: onPickPackage, current: id === packageId, place: `column ${id}` }}
                    />
                  </span>
                </Table.Th>
              ))}
              {page.pages > 1 && (
                <Table.Th scope="col" ta="center" className={classes.rest}>
                  <span className={classes.columnName}>{others}</span>
                </Table.Th>
              )}
            </Table.Tr>
          </Table.Thead>
          {groups.map((group) => (
            <Table.Tbody key={group.packageId}>
              <Table.Tr className={classes.group}>
                <Table.Th scope="rowgroup" data-axis="row">
                  <PackageName
                    named={names.get(group.packageId)!}
                    form="short"
                    leadsTo={{ id: group.packageId, onOpen, place: `group ${group.packageId}` }}
                  />
                </Table.Th>
                {page.shown.map((id) => (
                  <td key={id} />
                ))}
                {page.pages > 1 && <td className={classes.rest} />}
              </Table.Tr>
              {group.tables.map(row)}
            </Table.Tbody>
          ))}
        </DataTable>
      </Box>
    </Stack>
  );
}
