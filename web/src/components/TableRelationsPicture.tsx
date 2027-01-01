import { useMemo, useState, type KeyboardEvent } from "react";
import { Box, Group, Stack, Text, Title } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { useTranslation } from "react-i18next";
import type { TableRelation, TableSummary } from "../api/tables";
import { useOneTabStop } from "../hooks/useOneTabStop";
import { isArrow, nextPlace } from "../utils/codeMapLayout";
import type { Named } from "../utils/fileGroups";
import { formatCount } from "../utils/format";
import { revealHidden } from "../utils/hiddenText";
import { certaintyDash } from "../utils/graphStyles";
import { layoutRelations, type RelationNode } from "../utils/tableRelationsLayout";
import { unplaced, type TableGroup } from "../utils/tables";
import PackageName from "./PackageName";
import TableName from "./TableName";
import classes from "./Tables.module.css";

const HEADING_HEIGHT = 18;

const at = ({ x, y, width, height }: { x: number; y: number; width: number; height: number }) => ({
  left: x,
  top: y,
  width,
  height,
});

/**
 * How the tables refer to each other: a line from a table to the one it refers to, dashed where only candidates say so.
 * Pointing at a table, or moving to its name, leaves its own lines bright; a click on the name chooses it. The names
 * are one stop for the Tab key, and the arrow keys move between them.
 */
export default function TableRelationsPicture({
  groups,
  relations,
  names,
  holders,
  chosenId,
  onChoose,
  onOpen,
}: {
  groups: TableGroup[];
  relations: TableRelation[];
  names: Map<number, Named>;
  holders: Map<number, string>;
  chosenId: number | undefined;
  onChoose: (tableId: number) => void;
  onOpen: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  // The picture is narrowed to the width it has, and scrolls only where that is not enough.
  const { ref: frame, width: room } = useElementSize();
  const picture = useMemo(
    () => layoutRelations(groups, relations, holders, room > 0 ? room : undefined),
    [groups, relations, holders, room],
  );
  const [pointed, setPointed] = useState<number>();
  const { root, onFocus } = useOneTabStop();
  const lit = pointed ?? picture.nodes.find((node) => node.id === chosenId)?.id;
  const near = new Set([lit]);
  for (const line of picture.lines) {
    if (line.from === lit) near.add(line.to);
    if (line.to === lit) near.add(line.from);
  }
  const places = [
    ...picture.headings.map(({ packageId, y, width }) => ({ key: `package ${packageId}`, x: 0, y, width, height: HEADING_HEIGHT })),
    ...picture.nodes.map(({ id, x, y, width, height }) => ({ key: `table ${id}`, x, y, width, height })),
  ];
  const without = unplaced(relations).length;

  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || !isArrow(event.key)) return;
    const key = (event.target as HTMLElement).closest<HTMLElement>("[data-place]")?.dataset.place;
    const from = places.find((place) => place.key === key);
    if (!from) return;
    event.preventDefault();
    const next = nextPlace(from, event.key, places);
    if (next) root.current!.querySelector<HTMLElement>(`[data-place="${next.key}"]`)!.focus();
  };

  const node = (one: RelationNode) => (
    <div
      key={one.id}
      className={`${classes.node} ${one.hub ? classes.hub : classes.leaf}`}
      style={at(one)}
      // The whole name, and what tells it from another of its name, where a box cuts them.
      title={[one.table.name, holders.get(one.id)]
        .filter((part) => part !== undefined)
        .map(revealHidden)
        .join(" · ")}
      data-table={one.id}
      data-on={one.id === lit || undefined}
      data-off={(lit !== undefined && !near.has(one.id)) || undefined}
      onMouseEnter={() => setPointed(one.id)}
      onMouseLeave={() => setPointed(undefined)}
      onFocus={() => setPointed(one.id)}
      onBlur={() => setPointed(undefined)}
    >
      <TableName
        table={one.table}
        holder={holders.get(one.id)}
        onOpen={onChoose}
        current={one.id === chosenId}
        place={`table ${one.id}`}
        size="xs"
      />
      {one.hub ? (
        <Text component="span" size="xs" c="dimmed" fw={400}>
          {t("tables.relations.referrers", { count: one.referrers, value: count(one.referrers) })}
        </Text>
      ) : (
        <span className={classes.dot} aria-hidden="true" />
      )}
    </div>
  );

  /** Tables that have no line, so that each is still named and can be chosen; nothing where there is none. */
  const listed = (title: string, tables: TableSummary[]) =>
    tables.length > 0 && (
      <Stack gap={4}>
        <Title order={4} size="h6">
          {title}
        </Title>
        <Group component="ul" gap="2px 12px" p={0} m={0} style={{ listStyle: "none" }}>
          {tables.map((table) => (
            <li key={table.id}>
              <TableName table={table} holder={holders.get(table.id)} onOpen={onChoose} current={table.id === chosenId} size="xs" />
            </li>
          ))}
        </Group>
      </Stack>
    );

  return (
    <Stack gap="sm">
      {picture.nodes.length > 0 && (
        <Box ref={frame} className={classes.scroller}>
          <div
            ref={root}
            className={classes.picture}
            data-lit={lit === undefined ? undefined : true}
            style={{ width: picture.width, height: picture.height }}
            role="group"
            aria-label={t("tables.relations.label")}
            onFocus={onFocus}
            onKeyDown={move}
          >
            <svg className={classes.lines} width={picture.width} height={picture.height} aria-hidden="true">
              {picture.lines.map((line) => (
                <path
                  key={`${line.from} ${line.to}`}
                  className={classes.line}
                  d={line.path}
                  strokeDasharray={certaintyDash(line.candidate ? "CANDIDATE" : "EXACT")}
                  data-from={line.from}
                  data-to={line.to}
                  data-on={(lit !== undefined && (line.from === lit || line.to === lit)) || undefined}
                />
              ))}
            </svg>
            {picture.headings.map(({ packageId, y, width }) => (
              <Text
                key={packageId}
                component="div"
                size="xs"
                className={classes.heading}
                style={at({ x: 0, y, width, height: HEADING_HEIGHT })}
              >
                <PackageName
                  named={names.get(packageId)!}
                  form="short"
                  leadsTo={{ id: packageId, onOpen, place: `package ${packageId}` }}
                />
              </Text>
            ))}
            {picture.nodes.map(node)}
          </div>
        </Box>
      )}
      {listed(t("tables.relations.lone", { value: count(picture.lone.length) }), picture.lone)}
      {listed(t("tables.relations.selves", { value: count(picture.selves.length) }), picture.selves)}
      {listed(t("tables.relations.unstarted", { value: count(picture.unstarted.length) }), picture.unstarted)}
      <Text size="xs" c="dimmed">
        {t("tables.relations.note")}
        {without > 0 && ` ${t("tables.relations.unplaced", { value: count(without) })}`}
      </Text>
    </Stack>
  );
}
