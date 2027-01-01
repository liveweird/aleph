// Where everything in the picture of relations goes: the tables that only refer stand in a list by package on the left,
// those that others refer to stand right of it, by how far their own references go.
import type { TableRelation, TableSummary } from "../api/tables";
import { linksOf, unplaced, type Link, type TableGroup } from "./tables";

const ROW = 18;
const HEAD = 20;
const GROUP_GAP = 8;
export const HUB_HEIGHT = 40;
/**
 * The widths across the picture, as they are where there is room and as narrow as they still name the tables: a box,
 * the room between two columns of boxes, and the room between the list and the first column.
 */
const ACROSS = { box: { most: 184, least: 140 }, between: { most: 60, least: 8 }, gap: { most: 90, least: 40 } };
/** Right of the last column, where a line of a circle of references goes round. */
const ROUND = 44;
/** Two boxes of one column are at least, and at most, this far apart. */
const APART = { least: 46, most: 110 };
const CHARACTER = 6.6;
const LIST = { least: 10, most: 44 };

export interface RelationNode {
  /** The table's id. */
  id: number;
  table: TableSummary;
  /** A table that others refer to: a box that says how many. */
  hub: boolean;
  referrers: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface RelationLine {
  from: number;
  to: number;
  path: string;
  /** Every relation behind it is a candidate. */
  candidate: boolean;
}

export interface RelationPicture {
  width: number;
  height: number;
  /** The packages of the list, each as wide as its tables, so that the arrows find them under each other. */
  headings: { packageId: number; y: number; width: number }[];
  nodes: RelationNode[];
  lines: RelationLine[];
  /* The tables with no line to another one stand under the picture, by why they have none; each by name. */
  /** No relation names them. */
  lone: TableSummary[];
  /** They refer to themselves alone. */
  selves: TableSummary[];
  /** Relations with no table to start from refer to them. */
  unstarted: TableSummary[];
}

/** By table, the others it refers to or is referred to by. */
type Ends = Map<number, Set<number>>;

const add = (ends: Ends, from: number, to: number) => {
  const known = ends.get(from);
  if (known) known.add(to);
  else ends.set(from, new Set([to]));
};

/** How far the references of each table go: 0 for one that refers to none. A circle counts once. */
function depths(ids: readonly number[], to: Ends): Map<number, number> {
  const found = new Map<number, number>();
  const walked = new Set<number>();
  const depth = (id: number): number => {
    const known = found.get(id);
    if (known !== undefined) return known;
    if (walked.has(id)) return 0;
    walked.add(id);
    const targets = [...(to.get(id) ?? [])];
    const result = targets.length === 0 ? 0 : 1 + Math.max(...targets.map(depth));
    walked.delete(id);
    found.set(id, result);
    return result;
  };
  ids.forEach(depth);
  return found;
}

/** Each pair of tables once, without a table's references to itself; dashed only where every relation is a candidate. */
function pairs(links: readonly Link[]) {
  const found = new Map<string, { from: number; to: number; candidate: boolean }>();
  for (const { fromId, toId, relation } of links) {
    if (fromId === toId) continue;
    const key = `${fromId} ${toId}`;
    const candidate = relation.certainty === "CANDIDATE";
    const known = found.get(key);
    if (known) known.candidate &&= candidate;
    else found.set(key, { from: fromId, to: toId, candidate });
  }
  return [...found.values()];
}

function curve(a: RelationNode, b: RelationNode): string {
  const from = a.hub ? a.x + a.width : a.x + a.width - 3;
  const y = a.y + a.height / 2;
  const end = b.y + b.height / 2;
  // A circle of references: the line goes round on the right of both boxes.
  if (b.x < from) {
    const round = Math.max(from, b.x + b.width) + 40;
    return `M${from},${y}C${round},${y} ${round},${end} ${b.x + b.width},${end}`;
  }
  const half = (from + b.x) / 2;
  return `M${from},${y}C${half},${y} ${half},${end} ${b.x},${end}`;
}

/** The widths across, for [columns] of boxes in [room] pixels: narrower than the most where they would not fit. */
function across(columns: number, room: number | undefined) {
  const wide = (of: "most" | "least") =>
    ACROSS.gap[of] + columns * ACROSS.box[of] + (columns - 1) * ACROSS.between[of];
  const share =
    room === undefined ? 1 : Math.min(1, Math.max(0, (room - wide("least")) / (wide("most") - wide("least"))));
  const part = ({ most, least }: { most: number; least: number }) => Math.floor(least + share * (most - least));
  return { box: part(ACROSS.box), between: part(ACROSS.between), gap: part(ACROSS.gap) };
}

/** The tables of [tables] that have no line, sorted by what the relations say of them. */
function apart(tables: readonly TableSummary[], relations: readonly TableRelation[]) {
  const named = new Set(relations.flatMap((one) => [one.fromTableId, one.toTableId, one.throughTableId]));
  const fromNone = new Set(unplaced(relations).map((one) => one.toTableId));
  const sorted = [...tables].sort((a, b) => a.name.localeCompare(b.name));
  return {
    lone: sorted.filter((table) => !named.has(table.id)),
    selves: sorted.filter((table) => named.has(table.id) && !fromNone.has(table.id)),
    unstarted: sorted.filter((table) => fromNone.has(table.id)),
  };
}

/**
 * [groups] are the tables by package in the order they are listed in, [holders] what is written after a name that two
 * tables have; [room] is the width there is for the picture, which is as wide as it likes without one.
 */
export function layoutRelations(
  groups: readonly TableGroup[],
  relations: readonly TableRelation[],
  holders: ReadonlyMap<number, string>,
  room?: number,
): RelationPicture {
  const tables = groups.flatMap((group) => group.tables);
  const edges = pairs(linksOf(relations));
  const to: Ends = new Map();
  const by: Ends = new Map();
  for (const edge of edges) {
    add(to, edge.from, edge.to);
    add(by, edge.to, edge.from);
  }
  const leaves = tables.filter((table) => to.has(table.id) && !by.has(table.id));
  const written = (table: TableSummary) => {
    const holder = holders.get(table.id);
    return table.name.length + (holder === undefined ? 0 : holder.length + " · ".length);
  };
  const longest = Math.min(LIST.most, Math.max(LIST.least, ...leaves.map(written)));
  const listWidth = 34 + Math.round(CHARACTER * longest);

  const nodes = new Map<number, RelationNode>();
  const headings: RelationPicture["headings"] = [];
  let y = 0;
  for (const group of groups) {
    const held = group.tables
      .filter((table) => to.has(table.id) && !by.has(table.id))
      .sort((a, b) => Math.min(...to.get(a.id)!) - Math.min(...to.get(b.id)!) || a.name.localeCompare(b.name));
    if (held.length === 0) continue;
    headings.push({ packageId: group.packageId, y, width: listWidth });
    y += HEAD;
    for (const table of held) {
      nodes.set(table.id, { id: table.id, table, hub: false, referrers: 0, x: 0, y, width: listWidth, height: ROW });
      y += ROW;
    }
    y += GROUP_GAP;
  }

  const hubs = tables.filter((table) => by.has(table.id));
  const depth = depths(hubs.map((table) => table.id), to);
  const columns = new Map<number, TableSummary[]>();
  for (const table of hubs) columns.set(depth.get(table.id)!, [...(columns.get(depth.get(table.id)!) ?? []), table]);
  const deepest = Math.max(0, ...columns.keys());
  const tallest = Math.max(0, ...[...columns.values()].map((column) => column.length));
  const height = Math.max(y, 260, tallest * APART.least + HUB_HEIGHT);

  const circle = edges.some((edge) => by.has(edge.from) && depth.get(edge.to)! >= depth.get(edge.from)!);
  const spare = circle ? ROUND : 2;
  const { box, between, gap: lead } = across(deepest + 1, room === undefined ? undefined : room - listWidth - spare);

  // The deepest first, so that what refers to a box mostly has its place before the box does.
  for (const level of [...columns.keys()].sort((a, b) => b - a)) {
    const column = columns.get(level)!;
    const gap = Math.max(APART.least, Math.min(APART.most, height / (column.length + 1)));
    const placed = column
      .map((table) => {
        const sources = [...by.get(table.id)!].flatMap((id) => nodes.get(id) ?? []);
        const middle = sources.length
          ? sources.reduce((sum, node) => sum + node.y + node.height / 2, 0) / sources.length
          : height / 2;
        return { table, top: Math.max(0, middle - HUB_HEIGHT / 2) };
      })
      .sort((a, b) => a.top - b.top || a.table.id - b.table.id);
    placed.forEach((one, index) => {
      if (index > 0) one.top = Math.max(one.top, placed[index - 1].top + gap);
    });
    // Back up from the foot, where the column has grown past it.
    for (let index = placed.length - 1; index >= 0; index--) {
      placed[index].top = Math.min(placed[index].top, height - HUB_HEIGHT - (placed.length - 1 - index) * gap);
    }
    const x = listWidth + lead + (deepest - level) * (box + between);
    for (const { table, top } of placed) {
      nodes.set(table.id, {
        id: table.id,
        table,
        hub: true,
        referrers: by.get(table.id)!.size,
        x,
        y: top,
        width: box,
        height: HUB_HEIGHT,
      });
    }
  }

  return {
    width: hubs.length ? listWidth + lead + deepest * (box + between) + box + spare : listWidth,
    height,
    headings,
    nodes: [...nodes.values()],
    lines: edges.map(({ from, to: target, candidate }) => ({
      from,
      to: target,
      candidate,
      path: curve(nodes.get(from)!, nodes.get(target)!),
    })),
    ...apart(
      tables.filter((table) => !to.has(table.id) && !by.has(table.id)),
      relations,
    ),
  };
}
