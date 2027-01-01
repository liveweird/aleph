// The tables of a small shop, as the API would answer them: two packages that declare tables, one that only reads them.
import type { TableRelation, Tables, TableSummary, TableUse, TableUseCount, TableUses } from "../api/tables";

export const table = (id: number, name: string, packageId: number, overrides: Partial<TableSummary> = {}): TableSummary => ({
  id,
  name,
  packageId,
  holderId: 500 + id,
  holderName: `${name}Table`,
  fileId: 600 + id,
  path: `src/${name}Table.kt`,
  line: 3,
  test: false,
  ...overrides,
});

export const count = (tableId: number, packageId: number, counts: Partial<TableUseCount> = {}): TableUseCount => ({
  tableId,
  packageId,
  reading: 0,
  writing: 0,
  possiblyReading: 0,
  possiblyWriting: 0,
  ...counts,
});

export const packageOf = (id: number, name: string) => ({ id, name, qualifiedName: name });

const relation = (toTableId: number, sourceId: number, sourceName: string, overrides: Partial<TableRelation> = {}): TableRelation => ({
  toTableId,
  sourceId,
  sourceName,
  certainty: "EXACT",
  ...overrides,
});

export const CARTS = 11;
export const ITEMS = 12;
export const PAYMENTS = 13;
export const LINKS = 14;
export const AUDIT = 15;

export const SHOP: Tables = {
  packages: [packageOf(1, "shop.cart"), packageOf(2, "shop.pay"), packageOf(3, "shop.reports")],
  tables: [
    table(CARTS, "carts", 1),
    table(ITEMS, "items", 1),
    table(PAYMENTS, "payments", 2),
    // The name of a table of another package, told apart by what each is written in.
    table(LINKS, "items", 2, { holderName: "Links" }),
    table(AUDIT, "audit", 2),
  ],
  uses: [
    count(CARTS, 1, { reading: 2, writing: 1 }),
    count(CARTS, 3, { reading: 1 }),
    count(ITEMS, 1, { reading: 1 }),
    count(ITEMS, 2, { writing: 1 }),
    count(ITEMS, 3, { possiblyReading: 2 }),
    count(PAYMENTS, 2, { reading: 1, writing: 2 }),
    count(PAYMENTS, 1, { possiblyWriting: 1 }),
    count(LINKS, 3, { possiblyReading: 1 }),
  ],
  relations: [
    relation(CARTS, 101, "cartId", { fromTableId: ITEMS }),
    relation(CARTS, 102, "cart", { fromTableId: PAYMENTS, certainty: "CANDIDATE" }),
    relation(PAYMENTS, 103, "paidWith", { fromTableId: CARTS, throughTableId: LINKS }),
    relation(CARTS, 104, "owner"),
  ],
  totalTables: 5,
  truncated: false,
};

const row = (sourceId: number, sourceName: string, overrides: Partial<TableUse>): TableUse => ({
  sourceId,
  sourceName,
  sourceKind: "kotlin.function",
  packageId: 1,
  fileId: 31,
  path: "src/cart/Store.kt",
  access: "READS",
  certainty: "EXACT",
  places: 1,
  lines: [20],
  test: false,
  ...overrides,
});

/** Who uses the carts. */
export const CART_USES: TableUses = {
  packages: [packageOf(1, "shop.cart"), packageOf(3, "shop.reports")],
  uses: [
    row(201, "save", { access: "WRITES", places: 2, lines: [10, 12], note: "insert()" }),
    row(202, "find", {}),
    row(203, "total", { packageId: 3, fileId: 33, path: "src/reports/Totals.kt", lines: [5] }),
    row(204, "guess", { packageId: 3, fileId: 34, path: "src/reports/Guess.kt", certainty: "CANDIDATE", lines: [] }),
  ],
  totalUses: 4,
  truncated: false,
};
