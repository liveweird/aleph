// What the page of the endpoints makes of its answer: the tree of paths and its columns, what a mark sums up, what the
// filters let through, what is said above the picture, and where the arrow keys lead.
import type { EndpointLead, Endpoints, EndpointSummary, EndpointTable, WayEnd, WayStep } from "../api/endpoints";
import type { Access, Counts } from "./tables";

/** By endpoint id, the tables it leads to. An endpoint that leads to none has no entry. */
export type Leads = Map<number, EndpointLead[]>;

export function leadsByEndpoint(leads: readonly EndpointLead[]): Leads {
  const found: Leads = new Map();
  for (const lead of leads) {
    const held = found.get(lead.endpointId);
    if (held) held.push(lead);
    else found.set(lead.endpointId, [lead]);
  }
  return found;
}

/**
 * What some endpoints lead to together, as a mark and its words sum it up: the tables each access surely reaches, and
 * those it only possibly does, which are no sure ones. With how many of the endpoints nothing or not all is known of.
 */
export interface Tally extends Counts {
  notFollowed: number;
  cut: number;
}

export function tallyOf(endpoints: readonly EndpointSummary[], leads: Leads): Tally {
  const sure = { READS: new Set<number>(), WRITES: new Set<number>() };
  const possible = { READS: new Set<number>(), WRITES: new Set<number>() };
  let notFollowed = 0;
  let cut = 0;
  for (const endpoint of endpoints) {
    if (!endpoint.followed) notFollowed += 1;
    if (endpoint.cut) cut += 1;
    for (const lead of leads.get(endpoint.id) ?? []) (lead.possible ? possible : sure)[lead.access].add(lead.tableId);
  }
  const besides = (access: Access) => [...possible[access]].filter((id) => !sure[access].has(id)).length;
  return {
    reading: sure.READS.size,
    writing: sure.WRITES.size,
    possiblyReading: besides("READS"),
    possiblyWriting: besides("WRITES"),
    notFollowed,
    cut,
  };
}

export const leadsToTables = (counts: Counts) =>
  counts.reading + counts.writing + counts.possiblyReading + counts.possiblyWriting > 0;

/* ── Paths ────────────────────────────────────────────────────────────────── */

/** The parts of a path between its slashes: none for `/`, and an empty last one for a trailing slash. */
export function partsOf(path: string): string[] {
  const rest = path.startsWith("/") ? path.slice(1) : path;
  return rest === "" ? [] : rest.split("/");
}

/** A part that could not be read whole. */
export const isUnread = (part: string) => part.includes("…");

/** A part that stands for whatever a request says there, or that could not be read: `{id}`, `*`, `${..}`, `…`. */
export const isVariable = (part: string) => /(?:^[{:*$<])|(?:\{)/.test(part) || isUnread(part);

/** One row of the tree: a part of a path, or a chain of parts that nothing branches from. */
export interface PathNode {
  /** One for each row, whatever is filtered. */
  key: string;
  /** From the top, with its leading slash. */
  path: string;
  /** What the row itself adds to the one above it. */
  parts: string[];
  /** The endpoints at this path. */
  own: EndpointSummary[];
  /** Those at this path and below it. */
  all: EndpointSummary[];
  children: PathNode[];
}

interface Trie {
  part: string;
  own: EndpointSummary[];
  all: EndpointSummary[];
  kids: Map<string, Trie>;
}

const trieOf = (part: string): Trie => ({ part, own: [], all: [], kids: new Map() });

/** A trailing slash first, then the literal parts, then the variable ones. */
const rankOf = (part: string) => {
  if (part === "") return 0;
  return isVariable(part) ? 2 : 1;
};
const byPart = (a: Trie, b: Trie) => rankOf(a.part) - rankOf(b.part) || a.part.localeCompare(b.part);

/**
 * A row of the trie, with the parts below it that are alone and hold no endpoint of their own. A trailing slash and a
 * part that could not be read stay rows of their own.
 */
function packed(trie: Trie, group: string, above: string): PathNode {
  let node = trie;
  const parts = [node.part];
  while (node.own.length === 0 && node.kids.size === 1 && !isUnread(node.part)) {
    const [child] = node.kids.values();
    if (child.part === "" || isUnread(child.part)) break;
    parts.push(child.part);
    node = child;
  }
  const path = `${above}/${parts.join("/")}`;
  return {
    key: `${group}|${path}`,
    path,
    parts,
    own: node.own,
    all: node.all,
    children: [...node.kids.values()].sort(byPart).map((child) => packed(child, group, path)),
  };
}

/** The top rows of the endpoints of one group. The path `/` is a row of its own above the others. */
export function treeOf(endpoints: readonly EndpointSummary[], group: string): PathNode[] {
  const root = trieOf("");
  for (const endpoint of endpoints) {
    let node = root;
    for (const part of partsOf(endpoint.path)) {
      let next = node.kids.get(part);
      if (!next) {
        next = trieOf(part);
        node.kids.set(part, next);
      }
      node = next;
      node.all.push(endpoint);
    }
    node.own.push(endpoint);
  }
  const top = [...root.kids.values()].sort(byPart).map((child) => packed(child, group, ""));
  if (root.own.length === 0) return top;
  return [{ key: `${group}|`, path: "/", parts: [], own: root.own, all: root.own, children: [] }, ...top];
}

export interface ModuleTree {
  /** Absent for the endpoints that no module holds. */
  moduleId?: number;
  name?: string;
  count: number;
  rows: PathNode[];
}

/** Whether the endpoints are in more than one module, so that each module gets a heading of its own. */
export const isGrouped = (endpoints: readonly EndpointSummary[]) => new Set(endpoints.map((one) => one.moduleId)).size > 1;

/** One tree for each module, the one with the most endpoints first; with `grouped` off, one tree of them all. */
export function moduleTrees(
  endpoints: readonly EndpointSummary[],
  modules: Endpoints["modules"],
  grouped: boolean,
): ModuleTree[] {
  if (!grouped) return [{ count: endpoints.length, rows: treeOf(endpoints, "") }];
  const names = new Map(modules.map((module) => [module.id, module.name]));
  const held = new Map<number | undefined, EndpointSummary[]>();
  for (const endpoint of endpoints) {
    const group = held.get(endpoint.moduleId);
    if (group) group.push(endpoint);
    else held.set(endpoint.moduleId, [endpoint]);
  }
  return [...held]
    .map(([moduleId, group]) => ({
      moduleId,
      name: moduleId === undefined ? undefined : names.get(moduleId),
      count: group.length,
      rows: treeOf(group, String(moduleId ?? "")),
    }))
    .sort((a, b) => b.count - a.count || (a.name ?? "").localeCompare(b.name ?? ""));
}

/** Every row that has rows below it. */
export function branchesOf(rows: readonly PathNode[]): PathNode[] {
  return rows.flatMap((row) => (row.children.length > 0 ? [row, ...branchesOf(row.children)] : []));
}

/** The rows that are closed over [endpointId] until they are opened. */
export const branchesTo = (trees: readonly ModuleTree[], endpointId: number) =>
  trees.flatMap((tree) => branchesOf(tree.rows)).filter((row) => row.all.some((one) => one.id === endpointId));

export interface Row {
  node: PathNode;
  level: number;
  open: boolean;
}

/**
 * The rows on show, in their order. [opened] is told whether a row holds most of the endpoints of its level, as one that
 * is alone there does: such a row starts open, so that a tree never opens with little to see.
 */
export function shownRows(rows: readonly PathNode[], opened: (node: PathNode, holdsMost: boolean) => boolean, level = 1): Row[] {
  const total = rows.reduce((sum, node) => sum + node.all.length, 0);
  return rows.flatMap((node) => {
    const open = node.children.length > 0 && opened(node, node.all.length * 2 > total);
    return [{ node, level, open }, ...(open ? shownRows(node.children, opened, level + 1) : [])];
  });
}

const VERBS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
/** Any method, and one that could not be read: after every method that is named. */
const LAST = ["ANY", "…"];

/** The columns: the common methods, then others by name, then those that name none. */
export function columnsOfMethods(endpoints: readonly EndpointSummary[]): string[] {
  const methods = new Set(endpoints.map((one) => one.method));
  const others = [...methods].filter((method) => !VERBS.includes(method) && !LAST.includes(method)).sort((a, b) => a.localeCompare(b));
  return [...VERBS.filter((method) => methods.has(method)), ...others, ...LAST.filter((method) => methods.has(method))];
}

/* ── Filters, and endpoints alike ─────────────────────────────────────────── */

const writes = (leads: Leads, endpoint: EndpointSummary) =>
  (leads.get(endpoint.id) ?? []).filter((lead) => lead.access === "WRITES");

export function filterEndpoints(
  endpoints: readonly EndpointSummary[],
  leads: Leads,
  { q, writeOnly }: { q: string; writeOnly: boolean },
): EndpointSummary[] {
  const part = q.toLowerCase();
  return endpoints.filter(
    (one) => one.path.toLowerCase().includes(part) && (!writeOnly || (one.method === "GET" && writes(leads, one).length > 0)),
  );
}

/** What one cell of the tree holds: one method and path of one module. */
const placeOf = (endpoint: EndpointSummary) =>
  JSON.stringify([endpoint.moduleId, endpoint.method, partsOf(endpoint.path)]);

/** The endpoints that share a cell with [chosen], it first. */
export function alongside(endpoints: readonly EndpointSummary[], chosen: EndpointSummary): EndpointSummary[] {
  const place = placeOf(chosen);
  return [chosen, ...endpoints.filter((one) => one.id !== chosen.id && placeOf(one) === place)];
}

/** One for each method and path that is declared more than once. What could not be read whole may well differ. */
function doublesOf(endpoints: readonly EndpointSummary[]): EndpointSummary[] {
  const held = new Map<string, EndpointSummary[]>();
  for (const endpoint of endpoints) {
    if (isUnread(endpoint.path) || isUnread(endpoint.method)) continue;
    const place = placeOf(endpoint);
    held.set(place, [...(held.get(place) ?? []), endpoint]);
  }
  return [...held.values()].filter((same) => same.length > 1).map((same) => same[0]);
}

/* ── What stands out ──────────────────────────────────────────────────────── */

export interface Findings {
  /** No table to lead to at all. */
  noTables: boolean;
  followed: number;
  notFollowed: number;
  cut: number;
  /** How many of the followed lead to a table. */
  leading: number;
  /** The GET endpoints: how many can write, how many only possibly, and two of either to name. */
  gets: { followed: number; sure: number; possibly: number; examples: EndpointSummary[] };
  /** The endpoints that can write the most tables, where any can write one. */
  most?: { endpoint: EndpointSummary; tables: number; possibly: number; others: number };
  /** The tables no endpoint leads to, where that can be told: every endpoint and table listed, followed and whole. */
  unreached: EndpointTable[];
  doubles: EndpointSummary[];
}

const tablesWritten = (leads: Leads, endpoint: EndpointSummary, possible: boolean) =>
  writes(leads, endpoint).filter((lead) => lead.possible === possible).length;

function getsOf(followed: readonly EndpointSummary[], leads: Leads): Findings["gets"] {
  const gets = followed.filter((one) => one.method === "GET");
  const sure = gets.filter((one) => tablesWritten(leads, one, false) > 0);
  const possibly = gets.filter((one) => tablesWritten(leads, one, false) === 0 && tablesWritten(leads, one, true) > 0);
  // The smallest ways are the quickest to check.
  const examples = [...(sure.length > 0 ? sure : possibly)]
    .sort((a, b) => writes(leads, a).length - writes(leads, b).length || a.reached - b.reached || a.id - b.id)
    .slice(0, 2);
  return { followed: gets.length, sure: sure.length, possibly: possibly.length, examples };
}

function mostOf(followed: readonly EndpointSummary[], leads: Leads): Findings["most"] {
  const counted = followed.map((endpoint) => ({ endpoint, tables: tablesWritten(leads, endpoint, false) }));
  const tables = counted.reduce((most, one) => Math.max(most, one.tables), 0);
  if (tables === 0) return undefined;
  const top = counted.filter((one) => one.tables === tables);
  const [{ endpoint }] = top;
  return { endpoint, tables, possibly: tablesWritten(leads, endpoint, true), others: top.length - 1 };
}

export function findingsOf(data: Endpoints, leads: Leads): Findings {
  const followed = data.endpoints.filter((one) => one.followed);
  const notFollowed = data.endpoints.length - followed.length;
  const cut = followed.filter((one) => one.cut).length;
  const led = new Set(data.leads.map((lead) => lead.tableId));
  const whole = !data.truncated && notFollowed === 0 && cut === 0;
  return {
    noTables: data.tables.length === 0,
    followed: followed.length,
    notFollowed,
    cut,
    leading: followed.filter((one) => leads.has(one.id)).length,
    gets: getsOf(followed, leads),
    most: mostOf(followed, leads),
    unreached: whole ? data.tables.filter((table) => !table.test && !led.has(table.id)) : [],
    doubles: doublesOf(data.endpoints),
  };
}

/** The page of the endpoints with one of them chosen. */
export const endpointPath = (repositoryId: number, revisionId: number, endpointId: number) =>
  `/repositories/${repositoryId}/endpoints?revision=${revisionId}&endpoint=${endpointId}`;

/** The page of the endpoints by table, with one table chosen. */
export const tableEndpointsPath = (repositoryId: number, revisionId: number, tableId: number) =>
  `/repositories/${repositoryId}/endpoints?revision=${revisionId}&view=tables&table=${tableId}`;

/* ── By table ─────────────────────────────────────────────────────────────── */

/** What stands before the part of a path that says what it is about. */
const PREFIX = /^(?:api|rest|v\d+)$/;

/** The column of a path in the picture of the tables: its first part after those, or "" where it has none. */
export const sectionOf = (path: string) => partsOf(path).find((part) => !PREFIX.test(part)) ?? "";

export interface TableRow {
  table: EndpointTable;
  /** By column, how many endpoints lead to the table: a column with none has no entry. */
  cells: Map<string, Counts>;
  /** The endpoints that lead to it, each once. */
  all: number;
}

export interface TableMatrix {
  /** The columns, the one with the most endpoints first. */
  sections: string[];
  /** Every table, the one the most endpoints lead to first; those that none leads to come last. */
  rows: TableRow[];
}

const SIDES = {
  READS: { sure: "reading", possible: "possiblyReading" },
  WRITES: { sure: "writing", possible: "possiblyWriting" },
} as const satisfies Record<Access, { sure: keyof Counts; possible: keyof Counts }>;

export function tableMatrix(endpoints: readonly EndpointSummary[], leads: Leads, tables: readonly EndpointTable[]): TableMatrix {
  const held = new Map<string, number>();
  const rows = new Map(tables.map((table) => [table.id, { table, cells: new Map<string, Counts>(), all: 0 }]));
  for (const endpoint of endpoints) {
    const section = sectionOf(endpoint.path);
    held.set(section, (held.get(section) ?? 0) + 1);
    const counted = new Set<number>();
    for (const lead of leads.get(endpoint.id) ?? []) {
      // Every lead is of a listed table.
      const row = rows.get(lead.tableId)!;
      let cell = row.cells.get(section);
      if (!cell) {
        cell = { reading: 0, writing: 0, possiblyReading: 0, possiblyWriting: 0 };
        row.cells.set(section, cell);
      }
      cell[SIDES[lead.access][lead.possible ? "possible" : "sure"]] += 1;
      if (!counted.has(lead.tableId)) row.all += 1;
      counted.add(lead.tableId);
    }
  }
  return {
    sections: [...held.keys()].sort((a, b) => held.get(b)! - held.get(a)! || a.localeCompare(b)),
    rows: [...rows.values()].sort((a, b) => b.all - a.all || a.table.name.localeCompare(b.table.name)),
  };
}

/** One endpoint that leads to a table, by one access. */
export interface Leading {
  endpoint: EndpointSummary;
  possible: boolean;
  distance: number;
}

/** The endpoints that can use the table so, by path. */
export function endpointsOfTable(
  endpoints: readonly EndpointSummary[],
  leads: Leads,
  tableId: number,
  access: Access,
): Leading[] {
  return endpoints
    .flatMap((endpoint) =>
      (leads.get(endpoint.id) ?? [])
        .filter((lead) => lead.tableId === tableId && lead.access === access)
        .map(({ possible, distance }) => ({ endpoint, possible, distance })),
    )
    .sort((a, b) => a.endpoint.path.localeCompare(b.endpoint.path) || a.endpoint.method.localeCompare(b.endpoint.method));
}

/* ── The ways ─────────────────────────────────────────────────────────────── */

/** A table where a way ends at it: how it is used there, and by how many functions in all. */
export interface WayChip {
  tableId: number;
  users: number;
  accesses: { access: Access; possible: boolean }[];
}

/** One step of the ways with the steps that go on from it and the tables used in it. */
export interface WayNode {
  step: WayStep;
  next: WayNode[];
  chips: WayChip[];
}

export interface Ways {
  roots: WayNode[];
  /** The tables the endpoint leads to that no way is shown to. */
  hidden: WayChip[];
}

const keyOfUse = (one: { tableId: number; access: Access }) => `${one.tableId} ${one.access}`;

/** One chip for a table that is read and written by as many functions, else one for each of the two. */
function chipped(ends: readonly Pick<WayEnd, "tableId" | "access" | "possible" | "users">[]): WayChip[] {
  const held = new Map<string, WayChip>();
  for (const { tableId, access, possible, users } of ends) {
    const key = `${tableId} ${users}`;
    const chip = held.get(key);
    if (chip) chip.accesses.push({ access, possible });
    else held.set(key, { tableId, users, accesses: [{ access, possible }] });
  }
  return [...held.values()];
}

/**
 * The stored steps as a tree, with a chip where a way ends at a table. What is led to is what [leads] say, which is what
 * the marks and the sentences count: a way to anything else is not shown, and a table without a way is named apart.
 */
export function waysOf(steps: readonly WayStep[], ends: readonly WayEnd[], leads: readonly EndpointLead[]): Ways {
  const nodes = new Map(steps.map((step) => [step.step, { step, next: [], chips: [] } as WayNode]));
  const roots: WayNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.step.parentStep === undefined ? undefined : nodes.get(node.step.parentStep);
    (parent ? parent.next : roots).push(node);
  }
  const led = new Set(leads.map(keyOfUse));
  const byNode = new Map<WayNode, WayEnd[]>();
  const shown = new Set<string>();
  for (const end of ends) {
    const node = end.step === undefined ? undefined : nodes.get(end.step);
    if (!node || !led.has(keyOfUse(end))) continue;
    shown.add(keyOfUse(end));
    byNode.set(node, [...(byNode.get(node) ?? []), end]);
  }
  for (const [node, held] of byNode) node.chips = chipped(held);
  return { roots, hidden: chipped(leads.filter((lead) => !shown.has(keyOfUse(lead)))) };
}

/* ── The arrow keys ───────────────────────────────────────────────────────── */

/**
 * Where an arrow key, Home or End leads in the tree: [places] says for each row which of its columns hold something to
 * go to, the name being column 0. Up and down keep the column; from a name they go to the next row, to its name or else
 * its first mark.
 */
export function treeMove(key: string, places: readonly number[][], row: number, col: number): { row: number; col: number } | undefined {
  const cols = places[row];
  const at = (to: number | undefined) => (to === undefined ? undefined : { row, col: to });
  if (key === "ArrowLeft") return at(cols[cols.indexOf(col) - 1]);
  if (key === "ArrowRight") return at(cols[cols.indexOf(col) + 1]);
  if (key === "Home") return at(cols[0]);
  if (key === "End") return at(cols.at(-1));
  if (key !== "ArrowUp" && key !== "ArrowDown") return undefined;
  const step = key === "ArrowUp" ? -1 : 1;
  for (let next = row + step; next >= 0 && next < places.length; next += step) {
    if (places[next].includes(col)) return { row: next, col };
    if (col === 0) return { row: next, col: places[next][0] };
  }
  return undefined;
}
