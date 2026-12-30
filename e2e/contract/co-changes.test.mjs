// listCoChanges and listCoChangeCommits: 200, 400, 401, 404. They read the repository `habits` of fixtures/repos.sh, whose
// files five commits changed together and whose till one more changed alone.
import assert from "node:assert/strict";
import test from "node:test";
import { admin, BAD_IDS, call, habitsRepository, NO_SUCH_ID, newSession, sharedRepository } from "./support.mjs";

const CODE = "src/main/kotlin/till/";
const [DISCOUNT, REFUND, TILL] = ["Discount.kt", "Refund.kt", "Till.kt"].map((name) => CODE + name);

/** @returns {Promise<number>} The revision of `habits`. */
const revision = async () => (await habitsRepository()).currentRevision.id;

/** @param {any} pair */
const paths = (pair) => [pair.first.path, pair.second.path];

test("files that change together are listed with what the code has between them, to everybody signed in", async () => {
  const { token } = await newSession();
  const id = await revision();
  const history = (await call("getRevision", { token, params: { id }, expect: 200 })).body.history;
  assert.deepEqual(history.coChanges, { commits: 6, tooLarge: 0, leftOut: 0 });
  /** @param {Record<string, string | number | string[]>} query */
  const pairs = async (query) => (await call("listCoChanges", { token, params: { id }, query, expect: 200 })).body;

  // Six files make fifteen pairs, all with the same five commits.
  const all = await pairs({ pageSize: 100 });
  assert.equal(all.total, 15);
  assert.ok(all.items.every((/** @type {any} */ pair) => pair.shared === 5));

  const hidden = await pairs({ dependency: "NONE", setAside: "NONE" });
  assert.deepEqual(hidden.items.map(paths), [[DISCOUNT, REFUND], [REFUND, TILL]], "the till also changed alone, so its pair is the weaker");
  assert.deepEqual([hidden.items[1].first.changes, hidden.items[1].second.changes], [5, 6]);
  const joined = await pairs({ dependency: "SURE", setAside: "NONE" });
  assert.deepEqual(joined.items.map(paths), [[DISCOUNT, TILL]]);
  const untold = await pairs({ dependency: ["UNKNOWN"], setAside: ["NONE"] });
  assert.equal(untold.total, 3);
  assert.ok(untold.items.every((/** @type {any} */ pair) => paths(pair).includes("till.yaml") && pair.second.elementId === undefined));
  assert.equal((await pairs({ setAside: ["TEST", "DOCUMENT"] })).total, 9);

  const ofRefund = await pairs({ elementId: hidden.items[0].second.elementId, q: "TILL.KT" });
  assert.deepEqual(ofRefund.items.map(paths), [[REFUND, TILL]]);
  const second = await pairs({ page: 2, pageSize: 1, dependency: "NONE", setAside: "NONE" });
  assert.deepEqual([second.total, second.items], [2, [hidden.items[1]]]);
});

test("a pair opens into the commits that changed both files", async () => {
  const { token } = await newSession();
  const id = await revision();
  const { body } = await call("listCoChanges", { token, params: { id }, query: { q: "Till.kt", dependency: "SURE" }, expect: 200 });
  const params = { id, coChangeId: body.items[0].id };
  const listed = (await call("listCoChangeCommits", { token, params, expect: 200 })).body;
  assert.deepEqual(
    listed.items.map((/** @type {{ summary: string }} */ commit) => commit.summary),
    [5, 4, 3, 2, 1].map((round) => `feat: round ${round}`),
  );
  assert.equal(listed.items[0].kind, "FEATURE");
});

test("in a period the pairs and their commits are those written in it, counted back from the indexed commit", async () => {
  const { token } = await newSession();
  const id = await revision();
  const whole = (await call("listCoChanges", { token, params: { id }, query: { pageSize: 100 }, expect: 200 })).body;
  assert.equal(whole.period, undefined);

  // Every commit of `habits` is of 2024-01-01, so the last 30 days of its indexed commit hold them all, however late it is today.
  const lately = (await call("listCoChanges", { token, params: { id }, query: { last: "30d", pageSize: 100 }, expect: 200 })).body;
  assert.deepEqual(lately.period, { since: "2023-12-03", until: "2024-01-01", last: "30d", commits: 6 });
  assert.deepEqual([lately.total, lately.items], [whole.total, whole.items]);

  const later = (await call("listCoChanges", { token, params: { id }, query: { since: "2024-01-02" }, expect: 200 })).body;
  assert.deepEqual([later.items, later.total, later.period], [[], 0, { since: "2024-01-02", commits: 0 }]);

  const params = { id, coChangeId: whole.items[0].id };
  const behind = (await call("listCoChangeCommits", { token, params, query: { until: "2024-01-01" }, expect: 200 })).body;
  assert.deepEqual([behind.total, behind.period], [5, { until: "2024-01-01", commits: 6 }]);
  const before = (await call("listCoChangeCommits", { token, params, query: { until: "2023-12-31" }, expect: 200 })).body;
  assert.deepEqual([before.total, before.period.commits], [0, 0]);

  await call("listCoChanges", { token, params: { id }, query: { last: "30y" }, expect: 400 });
  await call("listCoChangeCommits", { token, params, query: { last: "1d", since: "2024-01-01" }, expect: 400 });
});

test("pairs that are not there are 404, a bad id or query 400, no session 401, and too few commits make none", async () => {
  const { token } = await admin();
  const id = await revision();
  for (const bad of BAD_IDS) {
    await call("listCoChanges", { token, params: { id: bad }, expect: 400 });
    await call("listCoChanges", { token, params: { id }, query: { elementId: bad }, expect: 400 });
    await call("listCoChangeCommits", { token, params: { id, coChangeId: bad }, expect: 400 });
  }
  /** @type {Record<string, string | number>[]} */
  const queries = [{ dependency: "EXACT" }, { setAside: "OTHER" }, { page: 0 }];
  for (const query of queries) {
    await call("listCoChanges", { token, params: { id }, query, expect: 400 });
  }
  await call("listCoChanges", { token, params: { id: NO_SUCH_ID }, expect: 404 });
  await call("listCoChangeCommits", { token, params: { id: NO_SUCH_ID, coChangeId: 0 }, expect: 404 });
  await call("listCoChangeCommits", { token, params: { id, coChangeId: NO_SUCH_ID }, expect: 404 });
  await call("listCoChanges", { params: { id }, expect: 401 });
  await call("listCoChangeCommits", { params: { id, coChangeId: 0 }, expect: 401 });

  const shared = (await sharedRepository()).currentRevision.id;
  assert.equal((await call("listCoChanges", { token, params: { id: shared }, expect: 200 })).body.total, 0);
});
