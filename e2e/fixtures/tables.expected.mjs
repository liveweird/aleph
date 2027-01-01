/**
 * What the tables of the code base in `tables/` are and who uses them, counted by hand from its source, never copied
 * from what Aleph answered. A change to a file there is a change here.
 *
 * The tables of Exposed are in `shop.data`, those of Jakarta in `shop.billing`, and `shop.report` only uses some.
 */

const STORE = "app/src/main/kotlin/shop/data/UserStore.kt";
const TESTS = "app/src/test/kotlin/shop/data/UserStoreTest.kt";
const REPORT = "app/src/main/kotlin/shop/report/Report.kt";
const TABLES = "app/src/main/kotlin/shop/data/Tables.kt";
const CUSTOMER = "app/src/main/java/shop/billing/Customer.java";
const INVOICE = "app/src/main/java/shop/billing/Invoice.java";

/** Each table by its name, with its package, what it is written in, and its file. */
export const TABLE_LIST = [
  ["archive", "shop.data", "Archive", TABLES],
  ["customers", "shop.billing", "Customer", CUSTOMER],
  ["invoices", "shop.billing", "Invoice", INVOICE],
  ["orders", "shop.data", "Orders", TABLES],
  ["users", "shop.data", "Users", TABLES],
];

/**
 * Table, package, and how many declarations of it read, write, possibly read and possibly write. The test of
 * `UserStore` is in the package it tests.
 */
export const USE_COUNTS = [
  ["invoices", "shop.billing", 1, 1, 0, 0],
  ["orders", "shop.report", 1, 0, 0, 0],
  ["users", "shop.data", 2, 3, 0, 0],
  ["users", "shop.report", 0, 0, 1, 0],
];

/** The same without the test code: `clear` writes `users` no more. */
export const PRODUCT_USE_COUNTS = [
  ["invoices", "shop.billing", 1, 1, 0, 0],
  ["orders", "shop.report", 1, 0, 0, 0],
  ["users", "shop.data", 2, 2, 0, 0],
  ["users", "shop.report", 0, 0, 1, 0],
];

/** The table referred from, the one referred to, and the column or field that does. */
export const RELATIONS = [
  ["invoices", "customers", "customer"],
  ["orders", "users", "buyer"],
];

/**
 * Who uses `users`, as the API orders it: the sure rows first, then by package, file and line. Declaration, access,
 * certainty, file, lines and whether it is test code.
 */
export const USERS_USES = [
  ["count", "READS", "EXACT", STORE, [7], false],
  ["add", "WRITES", "EXACT", STORE, [10], false],
  ["seed", "READS", "EXACT", STORE, [14], false],
  ["seed", "WRITES", "EXACT", STORE, [15], false],
  ["clear", "WRITES", "EXACT", TESTS, [7], true],
  ["COUNTED", "READS", "CANDIDATE", REPORT, [7], false],
];
