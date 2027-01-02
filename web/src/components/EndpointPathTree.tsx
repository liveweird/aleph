import { Fragment, memo, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { Box, Button, Group, Stack, Text, VisuallyHidden } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { IconChevronDown, IconChevronRight } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { EndpointSummary } from "../api/endpoints";
import { useEndpointWords } from "../hooks/useEndpointWords";
import type { useOpenedRows } from "../hooks/useOpenedRows";
import { useOneTabStop } from "../hooks/useOneTabStop";
import {
  branchesOf,
  isUnread,
  isVariable,
  leadsToTables,
  shownRows,
  tallyOf,
  treeMove,
  type Leads,
  type ModuleTree,
  type PathNode,
  type Row,
} from "../utils/endpoints";
import { formatCount } from "../utils/format";
import { revealHidden } from "../utils/hiddenText";
import CodeText from "./CodeText";
import ElementLink from "./ElementLink";
import classes from "./Endpoints.module.css";
import { NoTableDot } from "./EndpointsLegend";
import TableUseMark from "./TableUseMark";

type Words = ReturnType<typeof useEndpointWords>;

const METHOD_WORDS = { ANY: "endpoints.tree.anyMethod", "…": "endpoints.tree.unreadMethod" } as const;

/** What a row adds to the path above it; the variable parts are quieter and keep their signs. */
function PathLabel({ parts }: { parts: string[] }) {
  const { t } = useTranslation();
  return (
    <span className={classes.path} dir="ltr">
      /
      {parts.map((part, index) => (
        <Fragment key={index}>
          {index > 0 && "/"}
          <span className={isVariable(part) ? classes.variable : undefined} title={isUnread(part) ? t("endpoints.tree.unread") : undefined}>
            <CodeText text={part} />
          </span>
          {isUnread(part) && <VisuallyHidden> ({t("endpoints.tree.unread")})</VisuallyHidden>}
        </Fragment>
      ))}
    </span>
  );
}

/** One cell: the marks of its endpoints, the words for them, and a press that chooses one or opens the row. */
function Cell({
  node,
  method,
  endpoints,
  leads,
  closed,
  chosen,
  words,
}: {
  node: PathNode;
  method: string;
  endpoints: EndpointSummary[];
  leads: Leads;
  /** A closed row, whose cells sum what is below as well. */
  closed: boolean;
  chosen: number | undefined;
  words: Words;
}) {
  const { t, i18n } = useTranslation();
  const count = endpoints.length;
  // Both are text from the repository, which a hint and the hidden words take as it is.
  const named = { method: revealHidden(method), path: revealHidden(node.path) };
  const value = { count, value: formatCount(count, i18n.resolvedLanguage), ...named };
  const tally = tallyOf(endpoints, leads);
  let label = `${named.method} ${named.path}`;
  if (closed) label = t("endpoints.tree.below", value);
  else if (count > 1) label = t("endpoints.tree.several", value);
  const said = `${label}: ${words(tally, count)}`;
  const found = leadsToTables(tally);
  const pressed = endpoints.find((one) => one.id === chosen);
  return (
    <td role="gridcell">
      <button
        type="button"
        className={classes.cell}
        data-place=""
        tabIndex={-1}
        data-toggle={closed ? node.key : undefined}
        data-choose={closed ? undefined : (pressed ?? endpoints[0]).id}
        aria-pressed={closed ? undefined : pressed !== undefined}
        title={said}
      >
        {found && <TableUseMark counts={tally} />}
        <span className={classes.signs} aria-hidden="true">
          {!found && tally.notFollowed === 0 && tally.cut === 0 && <NoTableDot />}
          {tally.notFollowed > 0 && <span className={classes.sign}>?</span>}
          {tally.cut > 0 && <span className={classes.sign}>+</span>}
          {count > 1 && <span className={classes.many}>{closed ? value.value : `×${value.value}`}</span>}
        </span>
        <VisuallyHidden>{said}</VisuallyHidden>
      </button>
    </td>
  );
}

/** The cells of one row. Memoised, so that choosing an endpoint draws again only the rows it changes. */
const Cells = memo(function Cells({
  node,
  closed,
  columns,
  leads,
  chosen,
  words,
}: {
  node: PathNode;
  closed: boolean;
  columns: string[];
  leads: Leads;
  /** The chosen endpoint, where this row holds it. */
  chosen: number | undefined;
  words: Words;
}) {
  const held = closed ? node.all : node.own;
  return columns.map((method) => {
    const endpoints = held.filter((one) => one.method === method);
    if (endpoints.length === 0) return <td key={method} role="gridcell" />;
    return (
      <Cell
        key={method}
        node={node}
        method={method}
        endpoints={endpoints}
        leads={leads}
        closed={closed}
        chosen={chosen}
        words={words}
      />
    );
  });
});

/** One row of paths: its name, which opens and closes it where it has rows below, and its cells. */
function PathRow({
  row: { node, level, open },
  filtered,
  ...cells
}: {
  row: Row;
  filtered: boolean;
  columns: string[];
  leads: Leads;
  chosen: number | undefined;
  words: Words;
}) {
  const { t, i18n } = useTranslation();
  const branch = node.children.length > 0;
  const chosen = node.own.some((one) => one.id === cells.chosen) ? cells.chosen : undefined;
  const total = formatCount(node.all.length, i18n.resolvedLanguage);
  const label = <PathLabel parts={node.parts} />;
  return (
    <tr aria-level={level} aria-expanded={branch ? open : undefined}>
      <th role="rowheader" scope="row" style={{ paddingInlineStart: `${level - 1}rem` }} title={revealHidden(node.path)}>
        {branch && !filtered ? (
          <button type="button" className={classes.name} data-place="" tabIndex={-1} data-toggle={node.key} aria-expanded={open}>
            {open ? <IconChevronDown size={14} aria-hidden="true" /> : <IconChevronRight size={14} aria-hidden="true" />}
            {label}
            {!open && (
              <>
                <span className={classes.count} aria-hidden="true">
                  {total}
                </span>
                <VisuallyHidden>, {t("endpoints.tree.count", { count: node.all.length, value: total })}</VisuallyHidden>
              </>
            )}
          </button>
        ) : (
          <span className={classes.leaf}>{label}</span>
        )}
      </th>
      <Cells {...cells} node={node} closed={branch && !open} chosen={chosen} />
    </tr>
  );
}

/**
 * The endpoints as a tree of their paths against their methods. The names and the marks are one stop for the Tab key,
 * and the arrow keys move between them. While a filter holds, every row is open.
 */
export default function EndpointPathTree({
  trees,
  grouped,
  columns,
  leads,
  total,
  filtered,
  tableless,
  chosen,
  opened: { choices, setChoices, asked },
  onChoose,
  onOpen,
}: {
  trees: ModuleTree[];
  grouped: boolean;
  columns: string[];
  leads: Leads;
  /** The endpoints in the tree. */
  total: number;
  filtered: boolean;
  /** Whether there is no table that anything could lead to. */
  tableless: boolean;
  chosen: number | undefined;
  /** The rows opened and closed by hand, and what was last asked to be shown. */
  opened: ReturnType<typeof useOpenedRows>;
  onChoose: (endpointId: number) => void;
  onOpen: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => ({ count: value, value: formatCount(value, i18n.resolvedLanguage) });
  const words = useEndpointWords(tableless);
  const isOpen = (node: PathNode, holdsMost: boolean) => filtered || (choices.get(node.key) ?? holdsMost);
  const branches = useMemo(() => trees.flatMap((tree) => branchesOf(tree.rows)), [trees]);
  const shown = trees.map((tree) => ({ tree, rows: shownRows(tree.rows, isOpen) }));
  const keys = new Set(shown.flatMap((one) => one.rows).filter((row) => row.open).map((row) => row.node.key));
  const allOpen = branches.every((node) => keys.has(node.key));

  const { root, onFocus } = useOneTabStop();
  const { ref: frame, width } = useElementSize<HTMLDivElement>();
  const [fits, setFits] = useState(false);
  useLayoutEffect(() => {
    // The table's width is a whole number, the room for it need not be.
    setFits(root.current!.querySelector("table")!.offsetWidth <= Math.ceil(width));
  }, [root, width, columns]);
  // Also when the picture is first drawn: it may be reached by a link to one endpoint.
  const inView = useRef("");
  // After every draw until it is there: a filter that leaves it out is dropped a moment after it is asked for.
  useLayoutEffect(() => {
    if (inView.current === asked) return;
    const pressed = root.current!.querySelector('[aria-pressed="true"]');
    if (!pressed) return;
    inView.current = asked;
    pressed.scrollIntoView({ block: "nearest", inline: "nearest" });
  });

  const press = (event: MouseEvent) => {
    const button = (event.target as HTMLElement).closest<HTMLElement>("[data-toggle], [data-choose]");
    const { toggle, choose } = button?.dataset ?? {};
    if (toggle !== undefined) {
      // A closed row sums what is below, so a press on one of its marks opens it. The mark is gone then where the row
      // has no endpoint of its own in that column, and the focus would go with it: the name stays.
      if (!button!.hasAttribute("aria-expanded")) button!.closest("tr")!.querySelector<HTMLElement>("th [data-place]")!.focus();
      setChoices(new Map([...choices, [toggle, !keys.has(toggle)]]));
    } else if (choose !== undefined) {
      onChoose(Number(choose));
    }
  };

  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const from = (event.target as HTMLElement).closest<HTMLElement>("[data-place]");
    if (!from) return;
    const column = (place: HTMLElement) => {
      const cell = place.closest("th, td")!;
      return [...cell.parentElement!.children].indexOf(cell);
    };
    const rows = [...root.current!.querySelectorAll("tbody tr")]
      .map((row) => [...row.querySelectorAll<HTMLElement>("[data-place]")])
      .filter((row) => row.length > 0);
    const next = treeMove(
      event.key,
      rows.map((row) => row.map(column)),
      rows.findIndex((row) => row.includes(from)),
      column(from),
    );
    if (!next) return;
    event.preventDefault();
    const place = rows[next.row].find((one) => column(one) === next.col)!;
    place.focus();
    place.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  return (
    <Stack gap="xs" miw={0} ref={frame}>
      {!filtered && branches.length > 0 && (
        <Group justify="flex-end">
          <Button
            variant="subtle"
            color="gray"
            size="compact-xs"
            onClick={() => setChoices(new Map(branches.map((node) => [node.key, !allOpen])))}
          >
            {t(allOpen ? "endpoints.tree.closeAll" : "endpoints.tree.openAll")}
          </Button>
        </Group>
      )}
      {/* The presses are those of the buttons inside, which are memoised and carry what they do. */}
      <Box
        ref={root}
        className={classes.viewport}
        data-fits={fits || undefined}
        role="region"
        aria-label={t("endpoints.tree.region")}
        onFocus={onFocus}
        onKeyDown={move}
        onClick={press}
      >
        <table role="treegrid" aria-label={t("endpoints.tree.label")} className={classes.tree} style={{ "--columns": columns.length } as never}>
          <colgroup>
            <col />
            {columns.map((method) => (
              <col key={method} className={classes.column} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th scope="col">{t("endpoints.tree.count", count(total))}</th>
              {columns.map((method) => (
                <th key={method} scope="col">
                  {method === "ANY" || method === "…" ? t(METHOD_WORDS[method]) : <CodeText text={method} />}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map(({ tree, rows }) => (
              <Fragment key={tree.moduleId ?? "none"}>
                {grouped && (
                  <tr className={classes.module}>
                    <th role="rowheader" scope="rowgroup" colSpan={columns.length + 1}>
                      {tree.name === undefined ? (
                        t("endpoints.tree.noModule")
                      ) : (
                        <ElementLink element={{ id: tree.moduleId!, name: tree.name }} onOpen={onOpen} place="" fw={600} />
                      )}
                      <Text component="span" size="xs" c="dimmed" ml="xs">
                        {t("endpoints.tree.count", count(tree.count))}
                      </Text>
                    </th>
                  </tr>
                )}
                {rows.map((row) => (
                  <PathRow
                    key={row.node.key}
                    row={row}
                    filtered={filtered}
                    columns={columns}
                    leads={leads}
                    chosen={chosen}
                    words={words}
                  />
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </Box>
    </Stack>
  );
}
