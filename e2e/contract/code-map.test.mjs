// getCodeMap and getElementReach: 200, 400, 401, 404. They read the repository `hub` of fixtures/repos.sh, in which six
// files use Rates.kt and two of its three changes reached all of them.
import assert from "node:assert/strict";
import test from "node:test";
import { admin, BAD_IDS, call, hubRepository, NO_SUCH_ID, newSession } from "./support.mjs";

/** @returns {Promise<number>} The revision of `hub`. */
const revision = async () => (await hubRepository()).currentRevision.id;

/** @param {{ name: string }[]} items */
const names = (items) => items.map((item) => item.name).sort();

test("the code map gives every file with its size and what holds it, to everybody signed in", async () => {
  const { token } = await newSession();
  const id = await revision();
  assert.equal((await call("getRevision", { token, params: { id }, expect: 200 })).body.measures.reachCounted, true);
  /** @param {Record<string, string | number>} query */
  const map = async (query) => (await call("getCodeMap", { token, params: { id }, query, expect: 200 })).body;

  const all = await map({ test: "false" });
  assert.deepEqual([all.totalFiles, all.files.length, all.truncated], [7, 7, false]);
  const rates = all.files.find((/** @type {any} */ file) => file.name === "Rates.kt");
  const { total, reaching, reached } = rates.measures.changes;
  assert.deepEqual([rates.lines, total, reaching, reached], [9, 3, 2, 6]);
  const north = all.files.find((/** @type {any} */ file) => file.name === "North.kt");
  assert.equal(north.measures.changes.reaching, 0, "measured, and nothing");
  const desks = all.containers.find((/** @type {any} */ one) => one.id === north.parentId);
  assert.equal(desks.files, 3);
  assert.equal((await map({})).totalFiles, 8, "with the test");

  const inside = await map({ scopeId: desks.id, limit: 1 });
  assert.deepEqual([inside.scopeId, inside.totalFiles, inside.files.length, inside.truncated], [desks.id, 3, 1, true]);
  assert.deepEqual(inside.containers.map((/** @type {any} */ one) => [one.id, one.files]), [[desks.id, 3]]);
});

test("the reach of a file says who is disturbed when it changes, and through what", async () => {
  const { token } = await newSession();
  const id = await revision();
  const query = { sort: "-recentReaching", category: "FILE", pageSize: 2 };
  const [rates, next] = (await call("listElements", { token, params: { id }, query, expect: 200 })).body.items;
  assert.deepEqual([rates.name, next.measures.changes.reaching], ["Rates.kt", 0]);

  const reach = (await call("getElementReach", { token, params: { id, elementId: rates.id }, expect: 200 })).body;
  assert.deepEqual(names(reach.files), ["East.kt", "Lyon.kt", "North.kt", "Oslo.kt", "Rome.kt", "South.kt"], "and not the test");
  assert.deepEqual(names(reach.members), ["base", "rare"]);
  assert.deepEqual([reach.files[0].name, reach.files[0].changes, reach.totalFiles, reach.truncated], ["Rome.kt", 3, 6, false]);
  const base = reach.members.find((/** @type {any} */ member) => member.name === "base");
  const ofBase = reach.links.filter((/** @type {any} */ link) => link.memberId === base.id);
  assert.equal(ofBase.length, 6);
  assert.ok(ofBase.every((/** @type {any} */ link) => link.changes === 2 && !link.direct), "through the public function in front of it");

  const commits = (await call("listElementCommits", { token, params: { id, elementId: rates.id }, query: { reaching: "true" }, expect: 200 })).body;
  assert.deepEqual(commits.items.map((/** @type {any} */ commit) => commit.summary), ["feat: the base is three", "fix: the base is two"]);
  assert.deepEqual(commits.items[0].reached, { others: 6, through: { id: base.id, name: "base" } });

  // The graph's boxes carry the same numbers.
  const graph = (await call("getGraph", { token, params: { id }, query: { level: "FILE", test: "false" }, expect: 200 })).body;
  const drawn = graph.nodes.find((/** @type {any} */ node) => node.id === rates.id);
  assert.deepEqual(drawn.measures, rates.measures);

  const none = (await call("getElementReach", { token, params: { id, elementId: next.id }, expect: 200 })).body;
  assert.deepEqual(none, { members: [], files: [], links: [], totalFiles: 0, truncated: false });
});

test("in a period the code map counts the changes of the commits written in it", async () => {
  const { token } = await newSession();
  const id = await revision();
  const map = async (/** @type {Record<string, string>} */ period) =>
    (await call("getCodeMap", { token, params: { id }, query: { test: "false", ...period }, expect: 200 })).body;
  const rates = (/** @type {any} */ found) => found.files.find((/** @type {any} */ file) => file.name === "Rates.kt").measures.changes;

  // All four commits of `hub` are of 2024-01-01, the day of its indexed commit.
  const lately = await map({ last: "12m" });
  assert.deepEqual(lately.period, { since: "2023-01-02", until: "2024-01-01", last: "12m", commits: 4 });
  const { total, recent, reaching, recentReaching, reached } = rates(lately);
  assert.deepEqual([total, recent, reaching, recentReaching, reached], [3, 3, 2, 2, undefined]);
  const later = await map({ since: "2024-01-02" });
  assert.deepEqual([rates(later).total, rates(later).reaching, later.period], [0, 0, { since: "2024-01-02", commits: 0 }]);

  await call("getCodeMap", { token, params: { id }, query: { until: "never" }, expect: 400 });
});

test("what is not there is 404, a bad id or query 400, and no session 401", async () => {
  const { token } = await admin();
  const id = await revision();
  for (const bad of BAD_IDS) {
    await call("getCodeMap", { token, params: { id: bad }, expect: 400 });
    await call("getCodeMap", { token, params: { id }, query: { scopeId: bad }, expect: 400 });
    await call("getElementReach", { token, params: { id, elementId: bad }, expect: 400 });
  }
  /** @type {Record<string, string | number>[]} */
  const queries = [{ limit: 0 }, { limit: 5001 }, { test: "maybe" }, { scopeId: NO_SUCH_ID }];
  for (const query of queries) {
    await call("getCodeMap", { token, params: { id }, query, expect: 400 });
  }
  await call("listElementCommits", { token, params: { id, elementId: 0 }, query: { reaching: "maybe" }, expect: 400 });
  await call("getCodeMap", { token, params: { id: NO_SUCH_ID }, expect: 404 });
  await call("getElementReach", { token, params: { id: NO_SUCH_ID, elementId: 0 }, expect: 404 });
  await call("getElementReach", { token, params: { id, elementId: NO_SUCH_ID }, expect: 404 });
  await call("getCodeMap", { params: { id }, expect: 401 });
  await call("getElementReach", { params: { id, elementId: 0 }, expect: 401 });
});
