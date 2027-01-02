import { describe, expect, it } from "vitest";
import { AUDIT, CART_USES, CARTS, count, ITEMS, LINKS, packageOf, PAYMENTS, SHOP, table } from "../test/tables";
import { packageNames } from "./fileGroups";
import {
  accessUses,
  allPackages,
  columnPage,
  columnsThatFit,
  columnsOf,
  COLUMNS_AT_ONCE,
  filterGroups,
  findingsOf,
  groupsOf,
  holdersOf,
  linksOf,
  matrixMove,
  summed,
  tablePath,
  unplaced,
  usedByTables,
} from "./tables";

const names = packageNames(SHOP);
const used = usedByTables(SHOP.uses);
const groups = groupsOf(SHOP.tables, names);
const ids = (found: typeof groups) => found.map((group) => [group.packageId, group.tables.map((one) => one.id)]);

describe("the rows and columns of the matrix", () => {
  it("puts the package with the most tables first, and of two with as many the one named first", () => {
    expect(ids(groups)).toEqual([
      [2, [PAYMENTS, LINKS, AUDIT]],
      [1, [CARTS, ITEMS]],
    ]);
    expect(groupsOf([table(2, "b", 2), table(1, "a", 1)], names).map((group) => group.packageId)).toEqual([1, 2]);
  });

  it("puts the packages that declare tables first, then the others by how many tables they use", () => {
    expect(columnsOf(groups, used, names)).toEqual([2, 1, 3]);
    const more = { ...SHOP, packages: [...SHOP.packages, packageOf(4, "shop.admin"), packageOf(5, "shop.web")] };
    const admin = usedByTables([...SHOP.uses, count(CARTS, 5, { reading: 1 }), count(CARTS, 4, { reading: 1 })]);
    // A package that declares tables and uses none has no column.
    expect(columnsOf(groupsOf(more.tables, packageNames(more)), admin, packageNames(more))).toEqual([2, 1, 3, 4, 5]);
    expect(columnsOf(groups, usedByTables([count(CARTS, 3, { reading: 1 })]), names)).toEqual([3]);
  });

  it("shows a page of columns and keeps the rest for the sum", () => {
    const columns = Array.from({ length: COLUMNS_AT_ONCE + 3 }, (_, index) => index);
    expect(columnPage(columns, 1)).toMatchObject({ page: 1, pages: 2, first: 1, last: COLUMNS_AT_ONCE, hidden: [24, 25, 26] });
    // A page past the last one, as where the columns became fewer, is the last one.
    expect(columnPage(columns, 9)).toMatchObject({ page: 2, first: 25, last: 27, shown: [24, 25, 26] });
    expect(columnPage([], 1)).toMatchObject({ page: 1, pages: 1, shown: [], hidden: [] });
  });

  it("sums the counts of several packages, and of none gives nothing", () => {
    expect(summed([count(1, 1, { reading: 1, writing: 2 }), count(1, 2, { possiblyReading: 3, possiblyWriting: 4 })])).toEqual({
      reading: 1,
      writing: 2,
      possiblyReading: 3,
      possiblyWriting: 4,
    });
    expect(summed([])).toBeUndefined();
  });

  it("filters the rows to tables used outside their package, and to those a package uses", () => {
    expect(ids(filterGroups(groups, used, { outside: true, packageId: undefined }))).toEqual([
      [2, [PAYMENTS, LINKS]],
      [1, [CARTS, ITEMS]],
    ]);
    expect(ids(filterGroups(groups, used, { outside: false, packageId: 2 }))).toEqual([
      [2, [PAYMENTS]],
      [1, [ITEMS]],
    ]);
  });

  it("tells two tables of one name apart by what each is written in", () => {
    expect([...holdersOf(SHOP.tables)]).toEqual([
      [ITEMS, "itemsTable"],
      [LINKS, "Links"],
    ]);
  });
});

describe("what is said above the picture", () => {
  it("counts sure uses, and candidates apart", () => {
    const found = findingsOf(SHOP.tables, used, names);
    expect(found).toMatchObject({ total: 5, read: 1, possiblyRead: 2, possiblyWritten: 1 });
    expect(found.written.map((one) => [one.table.id, one.by])).toEqual([[ITEMS, [2]]]);
    expect(found.reader).toEqual({ packageId: 3, tables: 1, possibly: 2, declares: 0 });
    // Two tables are used by two packages each: the first by number is named, with how many share it.
    expect(found.most).toMatchObject({ packages: 2, possibly: 0, others: 1, table: { id: CARTS } });
    expect(found.unused.map((one) => one.id)).toEqual([AUDIT]);
  });

  it("names no reader and no most used table where nothing is sure", () => {
    const found = findingsOf(SHOP.tables, usedByTables([count(CARTS, 3, { possiblyReading: 1 })]), names);
    expect(found.reader).toBeUndefined();
    expect(found.most).toBeUndefined();
  });

  it("names no most used table where each is used by one package", () => {
    expect(findingsOf(SHOP.tables, usedByTables([count(CARTS, 3, { reading: 1 })]), names).most).toBeUndefined();
  });

  it("takes of two readers the one named first, and of two tables the one numbered first", () => {
    const found = findingsOf(
      SHOP.tables,
      usedByTables([
        count(ITEMS, 3, { reading: 1 }),
        count(ITEMS, 1, { reading: 1 }),
        count(CARTS, 2, { reading: 1 }),
        count(CARTS, 1, { reading: 1 }),
      ]),
      names,
    );
    expect(found.reader?.packageId).toBe(2);
    expect(found.most?.table.id).toBe(CARTS);
  });
});

describe("the panel of a table", () => {
  it("lists the files of each access by package, the table's own first", () => {
    const reads = accessUses(CART_USES.uses, "READS", 1, names);
    expect(reads).toMatchObject({ sureFiles: 2, possibleFiles: 1 });
    expect(reads.packages.map((held) => [held.packageId, held.files.map((file) => [file.fileId, file.sure, file.possible])])).toEqual([
      [1, [[31, 1, 0]]],
      [
        3,
        [
          [34, 0, 1],
          [33, 1, 0],
        ],
      ],
    ]);
    expect(accessUses(CART_USES.uses, "WRITES", 1, names)).toMatchObject({ sureFiles: 1, possibleFiles: 0 });
  });

  it("counts a declaration once, as sure where any of its uses is", () => {
    const [first] = CART_USES.uses;
    const both = accessUses([first, { ...first, certainty: "CANDIDATE" }], "WRITES", 1, names);
    expect(both.packages[0].files[0]).toMatchObject({ sure: 1, possible: 0 });
  });

  it("puts of two other packages the one with more declarations first", () => {
    const reads = accessUses(CART_USES.uses, "READS", 2, names);
    expect(reads.packages.map((held) => held.packageId)).toEqual([3, 1]);
  });

  it("merges the packages of two answers", () => {
    expect(allPackages(SHOP.packages, [packageOf(1, "shop.cart"), packageOf(9, "shop.more")]).map((one) => one.id)).toEqual([
      1, 2, 3, 9,
    ]);
  });
});

describe("who refers to whom", () => {
  it("draws a join table to both tables it joins, and nothing from a relation with no table", () => {
    expect(linksOf(SHOP.relations).map((link) => [link.fromId, link.toId])).toEqual([
      [ITEMS, CARTS],
      [PAYMENTS, CARTS],
      [LINKS, CARTS],
      [LINKS, PAYMENTS],
    ]);
    expect(unplaced(SHOP.relations).map((one) => one.sourceName)).toEqual(["owner"]);
  });

  it("draws a join of a table with itself once, and one that only has its target", () => {
    const joins = linksOf([
      { toTableId: 1, fromTableId: 1, throughTableId: 2, sourceId: 1, sourceName: "a", certainty: "EXACT" },
      { toTableId: 3, throughTableId: 2, sourceId: 2, sourceName: "b", certainty: "EXACT" },
    ]);
    expect(joins.map((link) => [link.fromId, link.toId])).toEqual([
      [2, 1],
      [2, 3],
    ]);
  });
});

describe("moving between the names of the matrix", () => {
  const counts = { column: 3, row: 4 };

  it.each([
    ["ArrowRight", "column", 0, { axis: "column", index: 1 }],
    ["ArrowRight", "column", 2, { axis: "column", index: 2 }],
    ["ArrowLeft", "column", 2, { axis: "column", index: 1 }],
    ["ArrowLeft", "column", 0, { axis: "row", index: 0 }],
    ["ArrowDown", "column", 2, { axis: "row", index: 0 }],
    ["ArrowDown", "row", 1, { axis: "row", index: 2 }],
    ["ArrowUp", "row", 1, { axis: "row", index: 0 }],
    ["ArrowUp", "row", 0, { axis: "column", index: 0 }],
    ["ArrowRight", "row", 3, { axis: "column", index: 0 }],
    ["Home", "row", 3, { axis: "row", index: 0 }],
    ["End", "column", 0, { axis: "column", index: 2 }],
  ] as const)("%s from %s %i", (key, axis, index, to) => {
    expect(matrixMove(key, axis, index, counts)).toEqual(to);
  });

  it("goes nowhere for another key, or where there is no name to go to", () => {
    expect(matrixMove("a", "row", 0, counts)).toBeUndefined();
    expect(matrixMove("ArrowRight", "row", 0, { column: 0, row: 4 })).toBeUndefined();
    expect(matrixMove("ArrowUp", "row", 0, { column: 0, row: 4 })).toBeUndefined();
  });

  it("writes the address of one table's page", () => {
    expect(tablePath(3, 5, 11)).toBe("/repositories/3/tables?revision=5&table=11");
  });
});

describe("the columns that fit", () => {
  // Names of 240 and columns of 34, so a room of 240 and k columns of 34.
  const widths = { names: 240, column: 34 };
  const room = (columns: number) => 240 + columns * 34;

  test.each([
    ["the room is not known", 0, 40, 24],
    ["17 columns have room, of which one is for all and one for the rest", room(17), 40, 15],
    ["a pixel less takes one away", room(17) - 1, 40, 14],
    ["every column fits beside the one for all", room(17), 16, 16],
    ["one more does not, and the rest takes a column", room(17), 17, 15],
    ["there is room for more than a page ever holds", room(60), 40, 24],
    ["there is room for more than a page and for every column", room(60), 30, 24],
    ["there is little room", room(5), 40, 6],
    ["there is none", 100, 40, 6],
  ])("where %s", (_, space, total, shown) => {
    expect(columnsThatFit(space, total, widths)).toBe(shown);
  });

  test("pages by the size it is given", () => {
    const columns = Array.from({ length: 14 }, (_, index) => index);
    expect(columnPage(columns, 2, 6)).toMatchObject({ pages: 3, first: 7, last: 12, shown: [6, 7, 8, 9, 10, 11] });
  });
});
