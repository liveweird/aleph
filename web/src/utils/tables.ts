// What the page of the tables makes of its answers: the rows and columns of the matrix, what is said above it, what the
// panel of one table lists, and which table refers to which.
import type { TableRelation, Tables, TableSummary, TableUse, TableUseCount } from "../api/tables";
import type { Named } from "./fileGroups";

export type Access = TableUse["access"];
export const ACCESSES: readonly Access[] = ["WRITES", "READS"];

/** How many declarations read and write: surely, and as candidates only. */
export type Counts = Pick<TableUseCount, "reading" | "writing" | "possiblyReading" | "possiblyWriting">;

export const sureOf = (counts: Counts, access: Access) => (access === "READS" ? counts.reading : counts.writing);
export const possibleOf = (counts: Counts, access: Access) =>
  access === "READS" ? counts.possiblyReading : counts.possiblyWriting;

/** By table id, what each package that uses it does to it. */
export type UsedBy = Map<number, Map<number, Counts>>;

export function usedByTables(uses: readonly TableUseCount[]): UsedBy {
  const used: UsedBy = new Map();
  for (const use of uses) {
    const packages = used.get(use.tableId) ?? new Map<number, Counts>();
    packages.set(use.packageId, use);
    used.set(use.tableId, packages);
  }
  return used;
}

/** The counts of several packages as one. A declaration is in one package, so none is counted twice. */
export function summed(parts: readonly Counts[]): Counts | undefined {
  if (parts.length === 0) return undefined;
  const total = { reading: 0, writing: 0, possiblyReading: 0, possiblyWriting: 0 };
  for (const part of parts) {
    total.reading += part.reading;
    total.writing += part.writing;
    total.possiblyReading += part.possiblyReading;
    total.possiblyWriting += part.possiblyWriting;
  }
  return total;
}

const nameOf = (names: Map<number, Named>, id: number) => names.get(id)?.full ?? "";
const byName = (names: Map<number, Named>) => (a: number, b: number) => nameOf(names, a).localeCompare(nameOf(names, b)) || a - b;

/** The tables that one package declares. */
export interface TableGroup {
  packageId: number;
  tables: TableSummary[];
}

/** The tables by the package that declares them, the package with the most first. */
export function groupsOf(tables: readonly TableSummary[], names: Map<number, Named>): TableGroup[] {
  const groups = new Map<number, TableSummary[]>();
  for (const table of tables) {
    const group = groups.get(table.packageId);
    if (group) group.push(table);
    else groups.set(table.packageId, [table]);
  }
  const named = byName(names);
  return [...groups]
    .map(([packageId, held]) => ({ packageId, tables: held }))
    .sort((a, b) => b.tables.length - a.tables.length || named(a.packageId, b.packageId));
}

/**
 * The packages that use a table: those that declare tables first, in the order of the rows, so that their own cells make
 * a diagonal, then the others by how many tables they use.
 */
export function columnsOf(groups: readonly TableGroup[], used: UsedBy, names: Map<number, Named>): number[] {
  const tables = new Map<number, number>();
  for (const group of groups) {
    for (const table of group.tables) {
      for (const id of used.get(table.id)?.keys() ?? []) tables.set(id, (tables.get(id) ?? 0) + 1);
    }
  }
  const declaring = groups.map((group) => group.packageId).filter((id) => tables.has(id));
  const first = new Set(declaring);
  const named = byName(names);
  const others = [...tables.keys()].filter((id) => !first.has(id)).sort((a, b) => tables.get(b)! - tables.get(a)! || named(a, b));
  return [...declaring, ...others];
}

export const COLUMNS_AT_ONCE = 24;

/** With fewer columns than this a matrix says too little, and it scrolls instead. */
const FEWEST_COLUMNS = 6;

/**
 * How many columns a page of a matrix holds so that it is all in view in `room`, beside the names: every one where
 * `total` fits with the column of what they come to in all, else as many as leave room for a column of the rest as well.
 * With the room not known yet, as many as a page ever holds.
 */
export function columnsThatFit(room: number, total: number, { names, column }: { names: number; column: number }): number {
  if (room <= 0) return COLUMNS_AT_ONCE;
  const beside = Math.floor((room - names) / column) - 1;
  const fit = total <= beside ? beside : beside - 1;
  return Math.max(FEWEST_COLUMNS, Math.min(COLUMNS_AT_ONCE, fit));
}

export interface ColumnPage<Column = number> {
  page: number;
  pages: number;
  /** The first and the last of those shown, counted from 1. */
  first: number;
  last: number;
  shown: Column[];
  /** Those on the other pages. */
  hidden: Column[];
}

export function columnPage<Column>(columns: readonly Column[], asked: number, size = COLUMNS_AT_ONCE): ColumnPage<Column> {
  const pages = Math.max(1, Math.ceil(columns.length / size));
  const page = Math.min(asked, pages);
  const from = (page - 1) * size;
  const shown = columns.slice(from, from + size);
  return {
    page,
    pages,
    first: from + 1,
    last: from + shown.length,
    shown,
    hidden: [...columns.slice(0, from), ...columns.slice(from + size)],
  };
}

/** Whether a package other than its own uses the table, a candidate use included. */
const isUsedOutside = (table: TableSummary, used: UsedBy) =>
  [...(used.get(table.id)?.keys() ?? [])].some((id) => id !== table.packageId);

export function filterGroups(
  groups: readonly TableGroup[],
  used: UsedBy,
  { outside, packageId }: { outside: boolean; packageId: number | undefined },
): TableGroup[] {
  return groups
    .map((group) => ({
      packageId: group.packageId,
      tables: group.tables.filter(
        (table) =>
          (!outside || isUsedOutside(table, used)) && (packageId === undefined || used.get(table.id)?.has(packageId) === true),
      ),
    }))
    .filter((group) => group.tables.length > 0);
}

/** By id, what tells a table from another of its name: what it is written in. Absent where the name says enough. */
export function holdersOf(tables: readonly Pick<TableSummary, "id" | "name" | "holderName">[]): Map<number, string> {
  const times = new Map<string, number>();
  for (const table of tables) times.set(table.name, (times.get(table.name) ?? 0) + 1);
  return new Map(tables.filter((table) => times.get(table.name)! > 1).map((table) => [table.id, table.holderName]));
}

/** What is said above the picture. Every number is of sure uses, and those by candidates only are counted apart. */
export interface Findings {
  total: number;
  read: number;
  possiblyRead: number;
  written: { table: TableSummary; by: number[] }[];
  possiblyWritten: number;
  /** The package that reads the most tables of others. */
  reader?: { packageId: number; tables: number; possibly: number; declares: number };
  /** The table that the most packages use, where more than one does; [others] are as many packages' as it. */
  most?: { table: TableSummary; packages: number; possibly: number; others: number };
  unused: TableSummary[];
}

/** The packages other than its own that use a table so: surely, and as candidates only. */
function outsiders(table: TableSummary, used: UsedBy, access: Access): { sure: number[]; possible: number[] } {
  const sure: number[] = [];
  const possible: number[] = [];
  for (const [id, counts] of used.get(table.id) ?? []) {
    if (id === table.packageId) continue;
    if (sureOf(counts, access) > 0) sure.push(id);
    else if (possibleOf(counts, access) > 0) possible.push(id);
  }
  return { sure, possible };
}

function topReader(tables: readonly TableSummary[], used: UsedBy, names: Map<number, Named>): Findings["reader"] {
  const sure = new Map<number, number>();
  const possibly = new Map<number, number>();
  for (const table of tables) {
    const found = outsiders(table, used, "READS");
    for (const id of found.sure) sure.set(id, (sure.get(id) ?? 0) + 1);
    for (const id of found.possible) possibly.set(id, (possibly.get(id) ?? 0) + 1);
  }
  const named = byName(names);
  const top = [...sure].sort(([a, x], [b, y]) => y - x || named(a, b)).at(0);
  if (!top) return undefined;
  const [packageId, count] = top;
  return {
    packageId,
    tables: count,
    possibly: possibly.get(packageId) ?? 0,
    declares: tables.filter((table) => table.packageId === packageId).length,
  };
}

/** Nothing where no table is used by two packages: "the most" of one each says nothing. */
function mostUsed(tables: readonly TableSummary[], used: UsedBy): Findings["most"] {
  const found = tables
    .map((table) => {
      const all = [...(used.get(table.id)?.values() ?? [])];
      const packages = all.filter((counts) => counts.reading + counts.writing > 0).length;
      return { table, packages, possibly: all.length - packages };
    })
    .filter((one) => one.packages > 1)
    .sort((a, b) => b.packages - a.packages || a.table.id - b.table.id);
  const top = found.at(0);
  return top && { ...top, others: found.filter((one) => one.packages === top.packages).length - 1 };
}

export function findingsOf(tables: readonly TableSummary[], used: UsedBy, names: Map<number, Named>): Findings {
  const reads = tables.map((table) => outsiders(table, used, "READS"));
  const writes = tables.map((table) => ({ table, ...outsiders(table, used, "WRITES") }));
  const named = byName(names);
  return {
    total: tables.length,
    read: reads.filter((one) => one.sure.length > 0).length,
    possiblyRead: reads.filter((one) => one.sure.length === 0 && one.possible.length > 0).length,
    written: writes.filter((one) => one.sure.length > 0).map(({ table, sure }) => ({ table, by: [...sure].sort(named) })),
    possiblyWritten: writes.filter((one) => one.sure.length === 0 && one.possible.length > 0).length,
    reader: topReader(tables, used, names),
    most: mostUsed(tables, used),
    unused: tables.filter((table) => !used.has(table.id)),
  };
}

/** The uses of one file of one access. `sure` and `possible` count declarations. */
export interface FileUses {
  fileId: number;
  path: string;
  sure: number;
  possible: number;
  uses: TableUse[];
}

export interface AccessUses {
  /** The files with a sure use, and those whose uses are all candidates. */
  sureFiles: number;
  possibleFiles: number;
  packages: { packageId: number; files: FileUses[] }[];
}

const isSure = (use: TableUse) => use.certainty !== "CANDIDATE";

function fileUses(uses: TableUse[]): FileUses {
  const all = new Set(uses.map((use) => use.sourceId)).size;
  const sure = new Set(uses.filter(isSure).map((use) => use.sourceId)).size;
  const [{ fileId, path }] = uses;
  return { fileId, path, sure, possible: all - sure, uses };
}

/** What reads or writes one table, by package and file: its own package first, and in each the busiest first. */
export function accessUses(
  uses: readonly TableUse[],
  access: Access,
  own: number,
  names: Map<number, Named>,
): AccessUses {
  const packages = new Map<number, Map<number, TableUse[]>>();
  for (const use of uses.filter((one) => one.access === access)) {
    const files = packages.get(use.packageId) ?? new Map<number, TableUse[]>();
    files.set(use.fileId, [...(files.get(use.fileId) ?? []), use]);
    packages.set(use.packageId, files);
  }
  const held = (files: FileUses[]) => files.reduce((sum, file) => sum + file.sure + file.possible, 0);
  const named = byName(names);
  const listed = [...packages]
    .map(([packageId, files]) => ({
      packageId,
      files: [...files.values()]
        .map(fileUses)
        .sort((a, b) => b.sure + b.possible - (a.sure + a.possible) || a.path.localeCompare(b.path)),
    }))
    .sort(
      (a, b) =>
        Number(b.packageId === own) - Number(a.packageId === own) || held(b.files) - held(a.files) || named(a.packageId, b.packageId),
    );
  const files = listed.flatMap((one) => one.files);
  const sureFiles = files.filter((file) => file.sure > 0).length;
  return { sureFiles, possibleFiles: files.length - sureFiles, packages: listed };
}

/** One table referring to another, by one relation. */
export interface Link {
  fromId: number;
  toId: number;
  relation: TableRelation;
}

/**
 * Who refers to whom. A relation that goes through a table of its own, as a join table, is drawn from that table to both
 * it joins; any other from the table of what holds it. One with neither has no end to start from.
 */
export function linksOf(relations: readonly TableRelation[]): Link[] {
  return relations.flatMap((relation) => {
    const { fromTableId, toTableId, throughTableId } = relation;
    if (throughTableId === undefined) {
      return fromTableId === undefined ? [] : [{ fromId: fromTableId, toId: toTableId, relation }];
    }
    // Once, where a table is joined to itself.
    const joined = [...new Set([fromTableId, toTableId])].filter(
      (id): id is number => id !== undefined && id !== throughTableId,
    );
    return joined.map((toId) => ({ fromId: throughTableId, toId, relation }));
  });
}

/** The relations that no table starts: those of a class that is mapped to no table of its own. */
export const unplaced = (relations: readonly TableRelation[]) =>
  relations.filter((relation) => relation.fromTableId === undefined && relation.throughTableId === undefined);

export type MatrixAxis = "column" | "row";

/**
 * Where an arrow key, Home or End leads from a name of the matrix: along its own names, and from the edge of one kind to
 * the other. Nothing for another key, or where there is no name to go to.
 */
export function matrixMove(
  key: string,
  axis: MatrixAxis,
  index: number,
  counts: Record<MatrixAxis, number>,
): { axis: MatrixAxis; index: number } | undefined {
  const other: MatrixAxis = axis === "column" ? "row" : "column";
  const [back, on, across] =
    axis === "column" ? ["ArrowLeft", "ArrowRight", "ArrowDown"] : ["ArrowUp", "ArrowDown", "ArrowRight"];
  const along = (to: number) => ({ axis, index: Math.max(0, Math.min(to, counts[axis] - 1)) });
  const over = counts[other] > 0 ? { axis: other, index: 0 } : undefined;
  if (key === back) return index > 0 ? along(index - 1) : over;
  if (key === on) return along(index + 1);
  if (key === across) return over;
  if (key === "Home") return along(0);
  return key === "End" ? along(counts[axis] - 1) : undefined;
}

/** The page of the tables with one of them chosen. */
export const tablePath = (repositoryId: number, revisionId: number, tableId: number) =>
  `/repositories/${repositoryId}/tables?revision=${revisionId}&table=${tableId}`;

/** The packages of both answers, each once: a use can be of a package the first answer had no room for. */
export function allPackages(...lists: readonly Tables["packages"][]): Tables["packages"] {
  return [...new Map(lists.flat().map((one) => [one.id, one])).values()];
}
