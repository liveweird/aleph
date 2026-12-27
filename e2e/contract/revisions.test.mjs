// getRevision: 200, 400, 401, 404. listRevisionFiles: 200, 400, 401, 404. It reads the revision of
// the shared fixture (fixtures/sources), which no test changes.
import assert from "node:assert/strict";
import test from "node:test";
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
  assert.equal(body.commit.summary, "A greeter");
  assert.equal(body.commit.time, Date.parse("2024-01-01T00:00:00Z"));
  assert.ok(body.components.length > 0, "what made it is recorded");

  const { indexed, syntaxErrors, skipped, withoutReferences } = body.files;
  assert.ok(indexed + syntaxErrors >= 2, "both Kotlin files of the sources");
  assert.ok(withoutReferences <= indexed, "those without references are among the indexed");
  const listed = (await call("listRevisionFiles", { token, params, expect: 200 })).body;
  assert.equal(listed.total, indexed + syntaxErrors + skipped);
  const paths = listed.items.map((/** @type {{ path: string }} */ file) => file.path);
  assert.deepEqual(paths, paths.toSorted());
  assert.ok(paths.includes("src/main/kotlin/demo/Greeter.kt"));
});

test("the files of a revision are searched, filtered, sorted and paged", async () => {
  const { token } = await admin();
  const params = { id: (await sharedRepository()).currentRevision.id };
  /** @param {Record<string, string | number>} query */
  const files = async (query) => (await call("listRevisionFiles", { token, params, query, expect: 200 })).body;

  const found = await files({ q: "GREETER" });
  assert.deepEqual(found.items.map((/** @type {{ path: string }} */ file) => file.path), ["src/main/kotlin/demo/Greeter.kt"]);
  assert.equal(found.items[0].plugin, "kotlin");
  assert.ok(found.items[0].bytes > 0 && found.items[0].lines > 0);
  const all = await files({});
  const last = await files({ sort: "-path", pageSize: 1 });
  assert.deepEqual([last.total, last.items], [all.total, [all.items.at(-1)]]);
  assert.equal((await files({ status: "SKIPPED" })).total, 0);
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
