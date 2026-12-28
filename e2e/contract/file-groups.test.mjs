// getFileGroups: 200, 400, 401, 404. It reads the repository `hub` of fixtures/repos.sh, in which six files use
// Rates.kt, so that all seven belong together.
import assert from "node:assert/strict";
import test from "node:test";
import { BAD_IDS, call, hubRepository, NO_SUCH_ID, newSession } from "./support.mjs";

/** @returns {Promise<number>} The revision of `hub`. */
const revision = async () => (await hubRepository()).currentRevision.id;

test("the file groups give every file of product code with its group, its package and its ties, to everybody signed in", async () => {
  const { token } = await newSession();
  const id = await revision();
  /** @param {Record<string, string | number>} query */
  const read = async (query) => (await call("getFileGroups", { token, params: { id }, query, expect: 200 })).body;

  const all = await read({});
  assert.deepEqual([all.grain, all.totalFiles, all.files.length, all.truncated], ["COARSE", 7, 7, false]);
  assert.deepEqual(all.leftOut, { test: 1, generated: 0 });
  const rates = all.files.find((/** @type {any} */ file) => file.name === "Rates.kt");
  const group = all.groups.find((/** @type {any} */ one) => one.id === rates.groupId);
  assert.deepEqual(group.centralFile, { id: rates.id, name: "Rates.kt" });
  assert.equal(all.files.filter((/** @type {any} */ file) => file.groupId === group.id).length, group.files);
  assert.ok(all.files.every((/** @type {any} */ file) => all.packages.some((/** @type {any} */ one) => one.id === file.packageId)));
  assert.ok(all.packages.every((/** @type {any} */ one) => typeof one.module === "string"), "each lies in a module");
  const ofRates = all.ties.filter((/** @type {any} */ tie) => tie.firstId === rates.id || tie.secondId === rates.id);
  assert.equal(ofRates.length, 6, "one with each file that uses it");

  assert.equal((await read({ grain: "FINE" })).grain, "FINE");
  const north = all.files.find((/** @type {any} */ file) => file.name === "North.kt");
  const inside = await read({ scopeId: north.packageId, limit: 1 });
  assert.deepEqual([inside.scopeId, inside.totalFiles, inside.files.length, inside.truncated], [north.packageId, 3, 1, true]);
  assert.deepEqual(inside.packages.map((/** @type {any} */ one) => one.id), [north.packageId]);
  assert.deepEqual(inside.ties, [], "a tie needs both of its files");
});

test("the file groups refuse what they cannot read, and nobody unknown reads them", async () => {
  const { token } = await newSession();
  const id = await revision();
  /** @type {Record<string, string | number>[]} */
  const queries = [{ grain: "coarse" }, { limit: 0 }, { limit: 5001 }, { scopeId: "x" }, { scopeId: NO_SUCH_ID }];
  for (const query of queries) {
    await call("getFileGroups", { token, params: { id }, query, expect: 400 });
  }
  for (const bad of BAD_IDS) await call("getFileGroups", { token, params: { id: bad }, expect: 400 });
  await call("getFileGroups", { token, params: { id: NO_SUCH_ID }, expect: 404 });
  await call("getFileGroups", { params: { id }, expect: 401 });
});
