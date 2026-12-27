// listIndexJobs: 200, 400, 401, 404. requestIndexJob: 202, 400, 401, 403, 404. getIndexJob: 200,
// 400, 401, 404. cancelIndexJob: 202, 400, 401, 403, 404, 409.
//
// What changes a job happens on the scratch repository, which only this file registers.
import assert from "node:assert/strict";
import test from "node:test";
import {
  admin,
  BAD_IDS,
  BOGUS_TOKEN,
  call,
  candidate,
  endedJob,
  NO_SUCH_ID,
  newSession,
  repositoryAt,
  SCRATCH_LOCATION,
  sharedRepository,
  unique,
} from "./support.mjs";

/** @param {number} id */
async function remove(id) {
  const { token } = await admin();
  await call("deleteRepository", { token, params: { id }, expect: 204 });
}

test.before(async () => {
  await candidate(SCRATCH_LOCATION);
  // A run that was cut short may have left it registered.
  const left = await repositoryAt(SCRATCH_LOCATION);
  if (left) await remove(left.id);
});

test("a repository's jobs are read by everybody, newest first", async () => {
  const repository = await sharedRepository();
  const job = repository.latestJob;
  assert.equal(job.status, "SUCCEEDED");
  assert.equal(job.revisionId, repository.currentRevision.id);
  assert.equal(job.errorCode, undefined);
  assert.equal(job.phase, undefined);

  const { token } = await newSession();
  assert.deepEqual((await call("getIndexJob", { token, params: { id: job.id }, expect: 200 })).body, job);
  const params = { id: repository.id };
  const listed = await call("listIndexJobs", { token, params, query: { status: "SUCCEEDED", sort: "-id", pageSize: 1 }, expect: 200 });
  assert.deepEqual(listed.body.items, [job]);
  assert.equal(listed.body.pageSize, 1);
  const none = await call("listIndexJobs", { token, params, query: { status: "PENDING" }, expect: 200 });
  assert.deepEqual(none.body, { items: [], page: 1, pageSize: 20, total: 0 });
});

test("a job is requested once while it is open, cancelled, and then has ended", async (t) => {
  const { token } = await admin();
  const created = await call("createRepository", { token, body: { name: `E2E ${unique()}`, location: SCRATCH_LOCATION }, expect: 201 });
  const repository = created.body;
  let removed = false;
  t.after(() => (removed ? undefined : remove(repository.id)));
  const params = { id: repository.id };
  await endedJob(repository.latestJob.id);

  // The worker may end a small job before the cancel arrives, which is a 409; then ask again.
  let cancelled;
  for (let attempt = 0; attempt < 20 && !cancelled; attempt += 1) {
    const requested = (await call("requestIndexJob", { token, params, expect: 202 })).body;
    assert.equal(requested.coalesced, false);
    const id = requested.job.id;
    const again = (await call("requestIndexJob", { token, params, expect: 202 })).body;
    if (again.coalesced) assert.equal(again.job.id, id);
    const answer = await call("cancelIndexJob", { token, params: { id } });
    if (answer.status === 202) {
      assert.equal(answer.body.id, id);
      assert.ok(answer.body.cancelRequestedAt >= answer.body.requestedAt);
      assert.ok(["RUNNING", "CANCELLED"].includes(answer.body.status), answer.body.status);
      cancelled = await endedJob(id);
    } else {
      assert.equal(answer.status, 409);
    }
    if (again.job.id !== id) await endedJob(again.job.id);
  }
  assert.ok(cancelled, "no job could be cancelled while it was open");
  assert.equal(cancelled.status, "CANCELLED");
  assert.equal(cancelled.revisionId, undefined);
  const refused = await call("cancelIndexJob", { token, params: { id: cancelled.id }, expect: 409 });
  assert.equal(refused.body.type, "urn:aleph:problem:index-job-finished");

  const newest = (await call("listIndexJobs", { token, params, expect: 200 })).body;
  const oldest = (await call("listIndexJobs", { token, params, query: { sort: "requestedAt" }, expect: 200 })).body;
  assert.equal(newest.total, oldest.total);
  assert.equal(oldest.items[0].id, repository.latestJob.id);
  assert.equal(newest.items.at(-1).id, repository.latestJob.id);

  // What the jobs of a removed repository answer, and its revision.
  const revisionId = (await call("getRepository", { token, params, expect: 200 })).body.currentRevision.id;
  await remove(repository.id);
  removed = true;
  await call("listIndexJobs", { token, params, expect: 404 });
  await call("requestIndexJob", { token, params, expect: 404 });
  await call("getIndexJob", { token, params: { id: cancelled.id }, expect: 404 });
  await call("cancelIndexJob", { token, params: { id: cancelled.id }, expect: 404 });
  await call("getRevision", { token, params: { id: revisionId }, expect: 404 });
  await call("listRevisionFiles", { token, params: { id: revisionId }, expect: 404 });
});

test("an id that is none or a query outside the limits is 400, and an id nothing has is 404", async () => {
  const { token } = await admin();
  for (const id of BAD_IDS) {
    await call("listIndexJobs", { token, params: { id }, expect: 400 });
    await call("requestIndexJob", { token, params: { id }, expect: 400 });
    await call("getIndexJob", { token, params: { id }, expect: 400 });
    await call("cancelIndexJob", { token, params: { id }, expect: 400 });
  }
  const params = { id: (await sharedRepository()).id };
  /** @type {Record<string, string | number | string[]>[]} */
  const bad = [{ pageSize: 101 }, { page: 0 }, { sort: "status" }, { sort: "id,requestedAt" }, { status: "DONE" }, { status: ["FAILED", "PENDING"] }];
  for (const query of bad) await call("listIndexJobs", { token, params, query, expect: 400 });
  const unknown = { id: NO_SUCH_ID };
  await call("listIndexJobs", { token, params: unknown, expect: 404 });
  await call("requestIndexJob", { token, params: unknown, expect: 404 });
  await call("getIndexJob", { token, params: unknown, expect: 404 });
  await call("cancelIndexJob", { token, params: unknown, expect: 404 });
});

test("without a session everything is 401, and only an administrator asks for a job or its end", async () => {
  const bad = { id: "abc" };
  await call("listIndexJobs", { params: bad, expect: 401 });
  await call("requestIndexJob", { params: bad, token: BOGUS_TOKEN, expect: 401 });
  await call("getIndexJob", { params: bad, expect: 401 });
  await call("cancelIndexJob", { params: bad, expect: 401 });

  const repository = await sharedRepository();
  const { token } = await newSession();
  await call("requestIndexJob", { token, params: { id: repository.id }, expect: 403 });
  await call("cancelIndexJob", { token, params: { id: repository.latestJob.id }, expect: 403 });
  await call("requestIndexJob", { token, params: bad, expect: 403 });
});
