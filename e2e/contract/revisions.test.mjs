// getRevision: 200, 400, 401, 404. listRevisionFiles: 200, 400, 401, 404. It reads the revision of
// the shared fixture (fixtures/shared, with what repos.sh adds to it), which no test changes.
import assert from "node:assert/strict";
import test from "node:test";
import { INDEXED, SKIPPED, SUMMARY } from "../fixtures/shared.expected.mjs";
import { admin, BAD_IDS, call, NO_SUCH_ID, newSession, sharedRepository } from "./support.mjs";

test("a revision says which commit it holds and what was made of it, to everybody", async () => {
  const repository = await sharedRepository();
  const { token } = await newSession();
  const params = { id: repository.currentRevision.id };
  const { body } = await call("getRevision", { token, params, expect: 200 });
  assert.equal(body.repositoryId, repository.id);
  assert.equal(body.jobId, repository.latestJob.id);
  assert.equal(body.status, "READY");
  assert.deepEqual(body.commit, repository.currentRevision.commit);
  assert.match(body.commit.id, /^[0-9a-f]{40}$/);
  assert.equal(body.commit.summary, SUMMARY);
  assert.equal(body.commit.time, Date.parse("2024-01-01T00:00:00Z"));
  assert.ok(body.components.length > 0, "what made it is recorded");
  // Two commits: the first adds every file of any type, the second changes one of them.
  const every = body.files.indexed + body.files.syntaxErrors + body.files.skipped + body.files.noLanguage;
  const { readings, coChanges, ...history } = body.history;
  assert.deepEqual(history, { state: "COMPLETE", commits: 2, changes: every + 1 });
  assert.deepEqual(coChanges, { commits: 2, tooLarge: 0, leftOut: 0 });
  // The files of the first are all new, so there is nothing to compare them with, except by name.
  assert.equal(readings.kinds.reduce((/** @type {number} */ sum, /** @type {{ commits: number }} */ row) => sum + row.commits, 0), 2);
  const compared = readings.changes.reduce((/** @type {number} */ sum, /** @type {{ changes: number }} */ row) => sum + row.changes, 0);
  assert.equal(compared + readings.notCompared, every + 1);
  assert.deepEqual(readings.renames, { found: 0, current: 0, partialCommits: 0 });

  const { indexed, syntaxErrors, skipped, withoutReferences } = body.files;
  // Whether the broken file counts as read or as one with syntax errors, shared-answer.test.mjs says.
  assert.equal(indexed + syntaxErrors, INDEXED.length + 1);
  assert.equal(skipped, Object.keys(SKIPPED).length);
  assert.ok(withoutReferences <= indexed, "those without references are among the indexed");
  const listed = (await call("listRevisionFiles", { token, params, query: { pageSize: 100 }, expect: 200 })).body;
  assert.equal(listed.total, indexed + syntaxErrors + skipped);
  const paths = listed.items.map((/** @type {{ path: string }} */ file) => file.path);
  assert.deepEqual(paths, paths.toSorted());
  for (const path of [...INDEXED, ...Object.keys(SKIPPED)]) assert.ok(paths.includes(path), path);
});

test("a revision sums what it declares, what depends on what and where references ended", async () => {
  const { token } = await admin();
  const params = { id: (await sharedRepository()).currentRevision.id };
  const { body } = await call("getRevision", { token, params, expect: 200 });

  // What is counted is what is listed; the shared code base is far below one page.
  const listed = (await call("listElements", { token, params, query: { external: "false", pageSize: 100 }, expect: 200 })).body;
  assert.equal(listed.total, listed.items.length);
  /** @type {Record<string, number>} */
  const byCategory = {};
  for (const { category } of listed.items) byCategory[category] = (byCategory[category] ?? 0) + 1;
  assert.deepEqual(
    Object.fromEntries(body.elements.map((/** @type {{ category: string, count: number }} */ row) => [row.category, row.count])),
    byCategory,
  );

  const calls = body.dependencies.find((/** @type {{ category: string }} */ row) => row.category === "CALL");
  assert.ok(calls?.totals.exact > 0, "the code calls what it declares");
  const { total, byKind } = body.resolution;
  assert.ok(total.references > 0);
  for (const tally of [total, ...byKind.map((/** @type {{ tally: Record<string, number> }} */ row) => row.tally)]) {
    assert.equal(tally.references, tally.exact + tally.container + tally.candidate + tally.external + tally.prefix + tally.unresolved);
    assert.equal(tally.unresolved, tally.notFound + tally.receiverUnknown + tally.tooMany);
  }
  assert.equal(total.references, byKind.reduce((/** @type {number} */ sum, /** @type {any} */ row) => sum + row.tally.references, 0));
});

test("the files of a revision are searched, filtered, sorted and paged", async () => {
  const { token } = await admin();
  const params = { id: (await sharedRepository()).currentRevision.id };
  /** @param {Record<string, string | number>} query */
  const files = async (query) => (await call("listRevisionFiles", { token, params, query, expect: 200 })).body;

  const found = await files({ q: "CUSTOMERTEXT" });
  assert.deepEqual(found.items.map((/** @type {{ path: string }} */ file) => file.path), [
    "app/src/main/kotlin/shop/app/CustomerText.kt",
  ]);
  assert.equal(found.items[0].plugin, "kotlin");
  assert.ok(found.items[0].bytes > 0 && found.items[0].lines > 0);
  const all = await files({ pageSize: 100 });
  const last = await files({ sort: "-path", pageSize: 1 });
  assert.deepEqual([last.total, last.items], [all.total, [all.items.at(-1)]]);
  const skipped = (await files({ status: "SKIPPED" })).items;
  assert.deepEqual(
    Object.fromEntries(skipped.map((/** @type {{ path: string, skipReason: string }} */ file) => [file.path, file.skipReason])),
    SKIPPED,
  );
  assert.equal((await files({ page: 9 })).items.length, 0);
});

test("a revision that is not there is 404, a bad id or query 400, and no session 401", async () => {
  const { token } = await admin();
  for (const operation of ["getRevision", "listRevisionFiles"]) {
    for (const id of BAD_IDS) await call(operation, { token, params: { id }, expect: 400 });
    await call(operation, { token, params: { id: NO_SUCH_ID }, expect: 404 });
    await call(operation, { params: { id: "abc" }, expect: 401 });
  }
  const params = { id: (await sharedRepository()).currentRevision.id };
  /** @type {Record<string, string | number | string[]>[]} */
  const bad = [{ pageSize: 101 }, { page: 0 }, { sort: "bytes" }, { status: "READY" }, { q: ["a", "b"] }, { q: "\0" }];
  for (const query of bad) await call("listRevisionFiles", { token, params, query, expect: 400 });
});
