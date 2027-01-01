// getTables and getTableUses: 200, 400, 401, 404. They read the repository `tables` of fixtures/repos.sh, and the
// answers are held against what is counted by hand from its files (fixtures/tables.expected.mjs).
import assert from "node:assert/strict";
import test from "node:test";
import { PRODUCT_USE_COUNTS, RELATIONS, TABLE_LIST, USE_COUNTS, USERS_USES } from "../fixtures/tables.expected.mjs";
import { BAD_IDS, call, NO_SUCH_ID, newSession, tablesRepository } from "./support.mjs";

/** @returns {Promise<number>} The revision of `tables`. */
const revision = async () => (await tablesRepository()).currentRevision.id;

/** @param {any[][]} rows */
const sorted = (rows) => rows.map((row) => JSON.stringify(row)).sort();

test("the tables of a revision come with their packages, their uses and their relations, to everybody signed in", async () => {
  const { token } = await newSession();
  const id = await revision();
  /** @param {Record<string, string | number>} query */
  const read = async (query) => (await call("getTables", { token, params: { id }, query, expect: 200 })).body;

  const all = await read({});
  assert.deepEqual([all.totalTables, all.tables.length, all.truncated], [5, 5, false]);
  const packageName = new Map(all.packages.map((/** @type {any} */ one) => [one.id, one.qualifiedName]));
  const tableName = new Map(all.tables.map((/** @type {any} */ table) => [table.id, table.name]));
  assert.deepEqual(
    sorted(all.tables.map((/** @type {any} */ table) => [table.name, packageName.get(table.packageId), table.holderName, table.path])),
    sorted(TABLE_LIST),
  );
  /** @param {any} answer */
  const counts = (answer) =>
    sorted(
      answer.uses.map((/** @type {any} */ use) => [
        tableName.get(use.tableId),
        packageName.get(use.packageId),
        use.reading,
        use.writing,
        use.possiblyReading,
        use.possiblyWriting,
      ]),
    );
  assert.deepEqual(counts(all), sorted(USE_COUNTS));
  assert.deepEqual(
    sorted(all.relations.map((/** @type {any} */ one) => [tableName.get(one.fromTableId), tableName.get(one.toTableId), one.sourceName])),
    sorted(RELATIONS),
  );

  const product = await read({ test: "false" });
  assert.deepEqual(counts(product), sorted(PRODUCT_USE_COUNTS));
  assert.equal((await read({ test: "true" })).totalTables, 0, "no table is declared in a test");
  const first = await read({ limit: 1 });
  assert.deepEqual([first.totalTables, first.tables.length, first.truncated], [5, 1, true]);
});

test("the uses of a table name each declaration with its place, the sure ones first", async () => {
  const { token } = await newSession();
  const id = await revision();
  const tables = (await call("getTables", { token, params: { id }, expect: 200 })).body.tables;
  const users = tables.find((/** @type {any} */ table) => table.name === "users");
  /** @param {number} elementId @param {Record<string, string | number>} query */
  const read = async (elementId, query) =>
    (await call("getTableUses", { token, params: { id, elementId }, query, expect: 200 })).body;
  /** @param {any} answer */
  const rows = (answer) =>
    answer.uses.map((/** @type {any} */ use) => [use.sourceName, use.access, use.certainty, use.path, use.lines, use.test]);

  const all = await read(users.id, {});
  assert.deepEqual(rows(all), USERS_USES);
  assert.deepEqual([all.totalUses, all.truncated], [6, false]);
  assert.ok(all.uses.every((/** @type {any} */ use) => all.packages.some((/** @type {any} */ one) => one.id === use.packageId)));
  assert.equal(all.uses.at(-1).note, "SQL()");

  const inTests = await read(users.id, { test: "true" });
  assert.deepEqual(rows(inTests), USERS_USES.filter((use) => use[5]));
  const first = await read(users.id, { limit: 2 });
  assert.deepEqual([rows(first), first.totalUses, first.truncated], [USERS_USES.slice(0, 2), 6, true]);

  // The object that a table is written in is no table.
  assert.deepEqual(await read(users.holderId, {}), { uses: [], packages: [], totalUses: 0, truncated: false });
});

test("the tables refuse what they cannot read, and nobody unknown reads them", async () => {
  const { token } = await newSession();
  const id = await revision();
  /** @type {Record<string, string | number>[]} */
  const queries = [{ test: "yes" }, { limit: 0 }, { limit: 2001 }, { limit: "x" }];
  for (const query of queries) {
    await call("getTables", { token, params: { id }, query, expect: 400 });
    await call("getTableUses", { token, params: { id, elementId: 0 }, query, expect: 400 });
  }
  for (const bad of BAD_IDS) {
    await call("getTables", { token, params: { id: bad }, expect: 400 });
    await call("getTableUses", { token, params: { id: bad, elementId: 0 }, expect: 400 });
    await call("getTableUses", { token, params: { id, elementId: bad }, expect: 400 });
  }
  await call("getTables", { token, params: { id: NO_SUCH_ID }, expect: 404 });
  await call("getTableUses", { token, params: { id: NO_SUCH_ID, elementId: 0 }, expect: 404 });
  await call("getTableUses", { token, params: { id, elementId: NO_SUCH_ID }, expect: 404 });
  await call("getTables", { params: { id }, expect: 401 });
  await call("getTableUses", { params: { id, elementId: 0 }, expect: 401 });
});
