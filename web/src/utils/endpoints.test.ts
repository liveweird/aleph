import { describe, expect, test } from "vitest";
import { endpoint, endpointsOf, endpointTable, lead, SHOP_ENDPOINTS, SHOP_WAYS, USERS, wayEnd, wayStep } from "../test/endpoints";
import {
  alongside,
  branchesOf,
  branchesTo,
  columnsOfMethods,
  endpointsOfTable,
  filterEndpoints,
  findingsOf,
  isGrouped,
  isUnread,
  isVariable,
  leadsByEndpoint,
  moduleTrees,
  partsOf,
  sectionOf,
  shownRows,
  tableMatrix,
  tallyOf,
  treeMove,
  treeOf,
  waysOf,
  type PathNode,
} from "./endpoints";

/** A tree as lines: how deep, what the row adds, and how many endpoints are its own. */
const drawn = (rows: readonly PathNode[], depth = 0): string[] =>
  rows.flatMap((row) => [
    `${"  ".repeat(depth)}/${row.parts.join("/")} ${row.own.length}/${row.all.length}`,
    ...drawn(row.children, depth + 1),
  ]);

const treeOfPaths = (...paths: string[]) => drawn(treeOf(paths.map((path, id) => endpoint(id, "GET", path)), ""));

describe("the parts of a path", () => {
  test.each([
    ["/", []],
    ["", []],
    ["/a", ["a"]],
    ["a/b", ["a", "b"]],
    ["/a/", ["a", ""]],
    ["/…", ["…"]],
    ["…", ["…"]],
    ["/…/openapi/v1", ["…", "openapi", "v1"]],
    ["/${conductor.a2a.basePath}/x", ["${conductor.a2a.basePath}", "x"]],
  ])("of %s", (path, parts) => {
    expect(partsOf(path)).toEqual(parts);
  });

  test("tells the parts that stand for something else, and those that could not be read", () => {
    for (const part of ["{id}", "{id?}", "{*path}", "*", "**", "${..}", "$name", ":id", "<id>", "…", "file-{name}", "v…"]) {
      expect(isVariable(part), part).toBe(true);
    }
    expect(["users", "login.html", "by-key", ""].filter(isVariable)).toEqual([]);
    expect([isUnread("…"), isUnread("a…b"), isUnread("{id}")]).toEqual([true, true, false]);
  });
});

describe("the tree of paths", () => {
  test("joins parts that nothing branches from, and keeps a row where an endpoint is", () => {
    expect(treeOfPaths("/public/share-links/{linkId}", "/public/share-links/{linkId}/points", "/a/b/c")).toEqual([
      "/a/b/c 1/1",
      "/public/share-links/{linkId} 1/2",
      "  /points 1/1",
    ]);
  });

  test("gives the root and a trailing slash rows of their own", () => {
    expect(treeOfPaths("/", "/a/", "/a/b")).toEqual(["/ 1/1", "/a 0/2", "  / 1/1", "  /b 1/1"]);
    // Alone under its part, a trailing slash is still a row below it.
    expect(treeOfPaths("/a/")).toEqual(["/a 0/1", "  / 1/1"]);
  });

  test("never joins a part that could not be read with another", () => {
    expect(treeOfPaths("/…/openapi/v1/tokens")).toEqual(["/… 0/1", "  /openapi/v1/tokens 1/1"]);
    expect(treeOfPaths("/api/…/x")).toEqual(["/api 0/1", "  /… 0/1", "    /x 1/1"]);
    expect(treeOfPaths("/…")).toEqual(["/… 1/1"]);
  });

  test("puts literal parts before the variable ones", () => {
    expect(treeOfPaths("/x/{id}", "/x/zeta", "/x/*", "/x/alpha", "/x/…")).toEqual([
      "/x 0/5",
      "  /alpha 1/1",
      "  /zeta 1/1",
      "  /… 1/1",
      "  /{id} 1/1",
      "  /* 1/1",
    ]);
  });

  test("keys each row by its module and whole path, and names every branch over an endpoint", () => {
    const trees = moduleTrees(SHOP_ENDPOINTS.endpoints, SHOP_ENDPOINTS.modules, false);
    expect(branchesOf(trees[0].rows).map((node) => node.key)).toEqual(["|/users", "|/users/{id}"]);
    expect(branchesTo(trees, 5).map((node) => node.path)).toEqual(["/users", "/users/{id}"]);
    // A row that holds the endpoint itself is over it too where it has rows below: closed, it only sums them.
    expect(branchesTo(trees, 1).map((node) => node.path)).toEqual(["/users"]);
    expect(branchesTo(trees, 6)).toEqual([]);
  });

  test("shows the rows that are open, and opens one that is alone at its level", () => {
    const rows = treeOf([endpoint(1, "GET", "/api/v1/a"), endpoint(2, "GET", "/api/v1/b")], "");
    const shown = shownRows(rows, (_, holdsMost) => holdsMost);
    expect(shown.map((row) => [row.node.path, row.level, row.open])).toEqual([
      ["/api/v1", 1, true],
      ["/api/v1/a", 2, false],
      ["/api/v1/b", 2, false],
    ]);
    expect(shownRows(rows, () => false)).toHaveLength(1);
  });

  test("opens a row that holds more than half of the endpoints of its level, at every level", () => {
    const paths = (...all: string[]) => {
      const rows = treeOf(all.map((path, id) => endpoint(id, "GET", path)), "");
      return shownRows(rows, (_, holdsMost) => holdsMost).map((row) => row.node.path);
    };
    // Three of five under `/api/v1`, beside two single rows; and below it, two of its three under `/a`.
    expect(paths("/api/v1/a/x", "/api/v1/a/y", "/api/v1/b", "/healthz", "/readyz")).toEqual([
      "/api/v1",
      "/api/v1/a",
      "/api/v1/a/x",
      "/api/v1/a/y",
      "/api/v1/b",
      "/healthz",
      "/readyz",
    ]);
    // Just half is not more than half.
    expect(paths("/api/a", "/api/b", "/healthz", "/readyz")).toEqual(["/api", "/healthz", "/readyz"]);
  });

  test("has a tree for each module, the largest first, and one for what no module holds", () => {
    const endpoints = [
      endpoint(1, "GET", "/a", { moduleId: 2 }),
      endpoint(2, "GET", "/b", { moduleId: 1 }),
      endpoint(3, "GET", "/c", { moduleId: 1 }),
      endpoint(4, "GET", "/d", { moduleId: undefined }),
    ];
    const modules = [
      { id: 1, name: "web" },
      { id: 2, name: "api" },
    ];
    expect(isGrouped(endpoints)).toBe(true);
    expect(isGrouped(endpoints.slice(1, 3))).toBe(false);
    expect(moduleTrees(endpoints, modules, true).map((tree) => [tree.moduleId, tree.name, tree.count])).toEqual([
      [1, "web", 2],
      [undefined, undefined, 1],
      [2, "api", 1],
    ]);
    expect(moduleTrees(endpoints, modules, true)[0].rows[0].key).toBe("1|/b");
  });

  test("orders the methods: the common ones, the others by name, then those that name none", () => {
    const methods = ["…", "ANY", "TRACE", "DELETE", "HEAD", "GET", "POST"];
    expect(columnsOfMethods(methods.map((method, id) => endpoint(id, method, "/a")))).toEqual([
      "GET",
      "POST",
      "DELETE",
      "HEAD",
      "TRACE",
      "ANY",
      "…",
    ]);
  });
});

describe("what endpoints lead to", () => {
  const leads = leadsByEndpoint(SHOP_ENDPOINTS.leads);
  const [one, , three, , , , , eight] = SHOP_ENDPOINTS.endpoints;

  test("sums tables once, and counts as possible only those that are not sure", () => {
    expect(tallyOf([one, three], leads)).toEqual({
      reading: 1,
      writing: 1,
      possiblyReading: 1,
      possiblyWriting: 0,
      notFollowed: 0,
      cut: 0,
    });
    // Surely read by one, possibly by another: a sure one.
    expect(tallyOf([one, eight], leads)).toMatchObject({ reading: 1, possiblyReading: 0 });
    expect(tallyOf([{ ...one, followed: false }, { ...three, cut: true }], new Map())).toMatchObject({ notFollowed: 1, cut: 1 });
  });

  test("lets through a part of a path, and the GET endpoints that can write", () => {
    const ids = (filters: { q: string; writeOnly: boolean }) =>
      filterEndpoints(SHOP_ENDPOINTS.endpoints, leads, filters).map((found) => found.id);
    expect(ids({ q: "USERS/{", writeOnly: false })).toEqual([3, 4, 5]);
    expect(ids({ q: "", writeOnly: true })).toEqual([1]);
    const possibly = leadsByEndpoint([lead(3, USERS, "WRITES", true)]);
    expect(filterEndpoints(SHOP_ENDPOINTS.endpoints, possibly, { q: "", writeOnly: true }).map((found) => found.id)).toEqual([3]);
  });

  test("puts beside the chosen one those of its method, path and module", () => {
    const { endpoints } = SHOP_ENDPOINTS;
    expect(alongside(endpoints, endpoints[6]).map((found) => found.id)).toEqual([7, 6]);
    expect(alongside(endpoints, endpoints[0]).map((found) => found.id)).toEqual([1]);
  });

  test("says what stands out of all that was followed", () => {
    const found = findingsOf(SHOP_ENDPOINTS, leads);
    expect(found).toMatchObject({ noTables: false, followed: 8, notFollowed: 0, cut: 0, leading: 6 });
    expect(found.gets).toMatchObject({ followed: 5, sure: 1, possibly: 0 });
    expect(found.gets.examples.map((one_) => one_.id)).toEqual([1]);
    expect(found.most).toMatchObject({ endpoint: { id: 4 }, tables: 2, possibly: 0, others: 0 });
    expect(found.unreached.map((table) => table.name)).toEqual(["audit_log"]);
    expect(found.doubles.map((one_) => one_.id)).toEqual([6]);
  });

  test("names no table as unreached where something was not looked at", () => {
    const unreached = (data: typeof SHOP_ENDPOINTS) => findingsOf(data, leadsByEndpoint(data.leads)).unreached.length;
    const [first, ...rest] = SHOP_ENDPOINTS.endpoints;
    expect(unreached({ ...SHOP_ENDPOINTS, truncated: true })).toBe(0);
    expect(unreached({ ...SHOP_ENDPOINTS, endpoints: [{ ...first, followed: false }, ...rest] })).toBe(0);
    expect(unreached({ ...SHOP_ENDPOINTS, endpoints: [{ ...first, cut: true }, ...rest] })).toBe(0);
    expect(unreached({ ...SHOP_ENDPOINTS, tables: [endpointTable(99, "fixtures", { test: true })] })).toBe(0);
  });

  test("names GET endpoints that only possibly write, ties of the most, and no most where nothing writes", () => {
    const data = endpointsOf([endpoint(1, "GET", "/a", { reached: 9 }), endpoint(2, "GET", "/b"), endpoint(3, "GET", "/c")], {
      leads: [lead(1, USERS, "WRITES", true), lead(2, USERS, "WRITES", true), lead(3, USERS, "WRITES", true)],
    });
    const found = findingsOf(data, leadsByEndpoint(data.leads));
    expect(found.gets).toMatchObject({ sure: 0, possibly: 3 });
    // The shortest ways first.
    expect(found.gets.examples.map((one_) => one_.id)).toEqual([2, 3]);
    expect(found.most).toBeUndefined();
    const sure = findingsOf(data, leadsByEndpoint([lead(1, USERS, "WRITES"), lead(2, USERS, "WRITES")]));
    expect(sure.most).toMatchObject({ endpoint: { id: 1 }, tables: 1, others: 1 });
  });

  test("calls nothing a double whose method or path could not be read whole", () => {
    const data = endpointsOf([
      endpoint(1, "GET", "/…"),
      endpoint(2, "GET", "/…"),
      endpoint(3, "…", "/a"),
      endpoint(4, "…", "/a"),
      endpoint(5, "GET", "/b", { moduleId: 1 }),
      endpoint(6, "GET", "/b", { moduleId: 2 }),
    ]);
    expect(findingsOf(data, new Map()).doubles).toEqual([]);
  });
});

describe("the ways", () => {
  test("are a tree of the steps, with a chip where a way ends at a table", () => {
    const { roots, hidden } = waysOf(SHOP_WAYS.steps, SHOP_WAYS.ends, [lead(1, USERS, "READS"), lead(1, 72, "WRITES")]);
    expect(roots).toHaveLength(1);
    const [all] = roots[0].next;
    expect(all.next.map((node) => node.step.name)).toEqual(["load", "audit"]);
    expect(all.next[0].next[0].chips).toEqual([{ tableId: USERS, users: 3, accesses: [{ access: "READS", possible: false }] }]);
    expect(hidden).toEqual([]);
  });

  test("shows nothing that is not led to, and names what is led to without a way", () => {
    const ends = [wayEnd(USERS, "READS", 0), wayEnd(72, "READS", 7), wayEnd(999, "READS", 0)];
    const leads = [lead(1, USERS, "READS"), lead(1, USERS, "WRITES"), lead(1, 72, "READS")];
    const { roots, hidden } = waysOf([wayStep(0, "list")], ends, leads);
    expect(roots[0].chips.map((chip) => chip.tableId)).toEqual([USERS]);
    expect(hidden.map((chip) => [chip.tableId, chip.accesses.map((one) => one.access)])).toEqual([
      [USERS, ["WRITES"]],
      [72, ["READS"]],
    ]);
  });
});

describe("the arrow keys in the tree", () => {
  // The head of a module; a row with its name and two marks; a leaf, whose name is nothing to go to.
  const places = [[0], [0, 1, 3], [2, 3]];

  test.each([
    ["ArrowRight", 1, 0, { row: 1, col: 1 }],
    ["ArrowRight", 1, 1, { row: 1, col: 3 }],
    ["ArrowRight", 1, 3, undefined],
    ["ArrowLeft", 1, 1, { row: 1, col: 0 }],
    ["ArrowLeft", 1, 0, undefined],
    ["Home", 1, 3, { row: 1, col: 0 }],
    ["End", 1, 0, { row: 1, col: 3 }],
    ["ArrowDown", 0, 0, { row: 1, col: 0 }],
    ["ArrowDown", 1, 0, { row: 2, col: 2 }],
    ["ArrowDown", 1, 3, { row: 2, col: 3 }],
    ["ArrowDown", 1, 1, undefined],
    ["ArrowUp", 2, 3, { row: 1, col: 3 }],
    ["ArrowUp", 2, 2, undefined],
    ["ArrowUp", 0, 0, undefined],
    ["a", 1, 0, undefined],
  ])("%s from row %i, column %i", (key, row, col, to) => {
    expect(treeMove(key, places, row, col)).toEqual(to);
  });
});

describe("the picture by table", () => {
  test.each([
    ["/api/v1/notes/{id}", "notes"],
    ["/rest/notes", "notes"],
    ["/v2/api/notes", "notes"],
    ["/apiary/x", "apiary"],
    ["/version/x", "version"],
    ["/api", ""],
    ["/", ""],
  ])("puts %s in the column of %j", (path, section) => {
    expect(sectionOf(path)).toBe(section);
  });

  test("counts the endpoints of each table by column, each once in all, and orders both by how many", () => {
    const { endpoints, leads, tables } = SHOP_ENDPOINTS;
    const matrix = tableMatrix(endpoints, leadsByEndpoint(leads), tables);
    expect(matrix.sections).toEqual(["users", "health", "…"]);
    expect(matrix.rows.map((row) => [row.table.name, row.all])).toEqual([
      ["users", 5],
      ["orders", 4],
      ["audit_log", 0],
    ]);
    expect(matrix.rows[0].cells.get("users")).toEqual({ reading: 2, writing: 2, possiblyReading: 0, possiblyWriting: 0 });
    expect(matrix.rows[0].cells.get("…")).toEqual({ reading: 0, writing: 0, possiblyReading: 1, possiblyWriting: 0 });
    expect(matrix.rows[0].cells.has("health")).toBe(false);
    // One endpoint that both reads and writes a table is one endpoint.
    const both = tableMatrix(
      [endpoint(1, "GET", "/a")],
      leadsByEndpoint([lead(1, USERS, "READS"), lead(1, USERS, "WRITES")]),
      [endpointTable(USERS, "users")],
    );
    expect(both.rows[0].all).toBe(1);
  });

  test("lists the endpoints that can use a table so, by path and then method", () => {
    const { endpoints, leads } = SHOP_ENDPOINTS;
    const found = endpointsOfTable(endpoints, leadsByEndpoint(leads), USERS, "READS");
    expect(found.map((one) => [one.endpoint.id, one.possible, one.distance])).toEqual([
      [8, true, 1],
      [1, false, 1],
      [3, false, 1],
    ]);
  });
});
