// listRepositoryCandidates: 200, 401, 403. listRepositories: 200, 400, 401. createRepository: 201,
// 400, 401, 403, 409. getRepository: 200, 400, 401, 404. updateRepository: 204, 400, 401, 403, 404,
// 409. deleteRepository: 204, 400, 401, 403, 404. setRepositorySourceControl: 204, 400, 401, 403,
// 404.
//
// One file, because a location is registered once at a time and Node runs the files side by side.
// The candidates are the folders of fixtures/repos.sh, as the running worker found them.
import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as pause } from "node:timers/promises";
import {
  admin,
  BAD_IDS,
  BASE_URL,
  BOGUS_TOKEN,
  call,
  endedJob,
  HABITS_LOCATION,
  HUB_LOCATION,
  MAVEN_LOCATION,
  TABLES_LOCATION,
  ENDPOINTS_LOCATION,
  MIXED_LOCATION,
  NO_SUCH_ID,
  newSession,
  SCRATCH_LOCATION,
  SHARED_LOCATION,
  sharedRepository,
  unique,
} from "./support.mjs";

/** What can be registered, and is by this file only. */
const FIT = ["bare.git", "group/nested", "plain", "with space"];
/** What can be registered too: by other files while this one runs, or by the browser journeys. */
const OTHERS = [SCRATCH_LOCATION, SHARED_LOCATION, HABITS_LOCATION, HUB_LOCATION, MIXED_LOCATION, MAVEN_LOCATION, TABLES_LOCATION, ENDPOINTS_LOCATION, "empty", "journey", "large", "redrawn"];
/** What the worker or the API refuses, and why. */
const REFUSED = {
  borrowing: "ALTERNATES",
  "gpj\\u202e": "UNSAFE_NAME",
  "linked-dir": "SYMLINK",
  "linked-ref": "SYMLINK",
  locked: "UNREADABLE",
  worktree: "GIT_FILE",
};

/** What the origin of `plain` holds besides its address (fixtures/repos.sh), and no answer may. */
const HIDDEN = ["made-up-user", "made-up-s3cr3t"];

/** @typedef {{ location: string, status: string, refusal?: string, isRegistered: boolean }} Candidate */
/** @typedef {{ id: number, name: string, location: string, createdAt: number, latestJob?: any, currentRevision?: any, sourceControl: any }} Repository */

/**
 * What of a repository stays while the worker indexes it: its jobs and revisions move on.
 *
 * @param {Repository} repository
 */
function identity({ id, name, location, createdAt }) {
  return { id, name, location, createdAt };
}

/** @returns {Promise<Candidate[]>} */
async function candidates() {
  const { token } = await admin();
  return (await call("listRepositoryCandidates", { token, expect: 200 })).body.items;
}

/** @param {Record<string, string | number>} query */
async function list(query = {}) {
  const { token } = await admin();
  return (await call("listRepositories", { token, query, expect: 200 })).body;
}

/**
 * Registers a repository and removes it when the test ends.
 *
 * @param {import("node:test").TestContext} t
 * @param {string} location
 * @param {string} [name]
 * @returns {Promise<Repository>}
 */
async function registered(t, location, name = `E2E ${unique()}`) {
  const { token } = await admin();
  const { body } = await call("createRepository", { token, body: { name, location }, expect: 201 });
  t.after(() => remove(body.id));
  return body;
}

/** @param {number} id */
async function remove(id) {
  const { token } = await admin();
  const read = await call("getRepository", { token, params: { id } });
  if (read.status === 200) await call("deleteRepository", { token, params: { id }, expect: 204 });
}

test.before(async () => {
  // The worker scans at its start, then every minute.
  for (let second = 0; second < 70; second += 1) {
    if ((await candidates()).length === FIT.length + OTHERS.length + Object.keys(REFUSED).length) break;
    await pause(1000);
  }
  // A run that was cut short may have left the fixtures registered.
  const { items } = await list({ pageSize: 100 });
  for (const repository of /** @type {Repository[]} */ (items)) {
    if (FIT.includes(repository.location)) await remove(repository.id);
  }
});

test("the candidates are what the worker found, those that fit first", async () => {
  const { token } = await admin();
  const { body } = await call("listRepositoryCandidates", { token, expect: 200 });
  const { items, truncated } = /** @type {{ items: Candidate[], truncated: boolean }} */ (body);
  assert.equal(truncated, false);
  assert.ok(items.every((item) => OTHERS.includes(item.location) || !item.isRegistered));
  assert.deepEqual(
    items.map((item) => item.status),
    [...FIT, ...OTHERS].map(() => "OK").concat(Object.keys(REFUSED).map(() => "REFUSED")),
  );
  assert.deepEqual(items.filter((item) => item.status === "OK").map((item) => item.location).sort(), [...FIT, ...OTHERS].sort());
  assert.ok(items.every((item) => (item.status === "OK") === (item.refusal === undefined)));
  const refused = items.filter((item) => item.status === "REFUSED").map((item) => [item.location, item.refusal]);
  assert.deepEqual(Object.fromEntries(refused), REFUSED);
});

test("a registered candidate is returned at its Location, without a path of the host", async (t) => {
  const { token } = await admin();
  const name = `E2E ${unique()}`;
  const created = await call("createRepository", { token, body: { name: `  ${name} `, location: "with space" }, expect: 201 });
  const { id, createdAt, latestJob } = created.body;
  t.after(() => remove(id));

  assert.deepEqual(identity(created.body), { id, name, location: "with space", createdAt });
  // The first index job is queued with the repository; the worker may have taken it already.
  assert.equal(latestJob.repositoryId, id);
  assert.equal(latestJob.requestedAt, createdAt);
  assert.ok(Math.abs(Date.now() - createdAt) < 60_000, "createdAt is now");
  const location = created.headers.get("location");
  assert.ok(location, "201 carries a Location header");
  assert.equal(new URL(location, BASE_URL).pathname, `/api/v1/repositories/${id}`);
  assert.deepEqual(identity((await call("getRepository", { token, params: { id }, expect: 200 })).body), identity(created.body));
  // It stays listed, and says that it is registered.
  const listed = (await candidates()).filter((item) => item.isRegistered && !OTHERS.includes(item.location));
  assert.deepEqual(listed, [{ location: "with space", status: "OK", isRegistered: true }]);

  // Every signed-in user reads.
  const { token: theirs } = await newSession();
  assert.deepEqual(identity((await call("getRepository", { token: theirs, params: { id }, expect: 200 })).body), identity(created.body));
  const found = await call("listRepositories", { token: theirs, query: { q: name.toUpperCase() }, expect: 200 });
  const { items, ...page } = found.body;
  assert.deepEqual(page, { page: 1, pageSize: 20, total: 1 });
  assert.deepEqual(items.map(identity), [identity(created.body)]);
});

test("only a candidate with status OK is registered", async (t) => {
  const { token } = await admin();
  const tag = unique();
  const unfit = [...Object.keys(REFUSED), "linked-file", "deep/one/two/three", "missing", "./plain", "plain/", "Plain", "/repos/plain"];
  for (const location of unfit) {
    const refused = await call("createRepository", { token, body: { name: `${tag} ${unique()}`, location }, expect: 409 });
    assert.equal(refused.body.type, "urn:aleph:problem:repository-not-a-candidate", location);
  }
  // What no listed location holds is a bad request, and so is a bad name, whatever the location.
  for (const location of ["gpj\u202e", "pla\0in", ""]) {
    await call("createRepository", { token, body: { name: `${tag} ${unique()}`, location }, expect: 400 });
  }
  for (const name of ["", "   ", "n".repeat(101), "a\nb", "a\u202eb", "a\u200bb", "a\u{e0041}", "\u200d"]) {
    await call("createRepository", { token, body: { name, location: "plain" }, expect: 400 });
    await call("createRepository", { token, body: { name, location: "missing" }, expect: 400 });
  }
  await call("createRepository", { token, body: { name: tag }, expect: 400 });
  await call("createRepository", { token, rawBody: "{ not json", expect: 400 });
  assert.equal((await list({ q: tag })).total, 0);
  // The candidate is looked at before who holds the name.
  const held = await registered(t, "plain", `${tag} held`);
  const refused = await call("createRepository", { token, body: { name: held.name, location: "missing" }, expect: 409 });
  assert.equal(refused.body.type, "urn:aleph:problem:repository-not-a-candidate");
});

test("a name or a location that is held is 409, and the type tells which", async (t) => {
  const { token } = await admin();
  const first = await registered(t, "plain");
  const second = await registered(t, "bare.git");

  /**
   * @param {string} name
   * @param {string} location
   */
  const taken = async (name, location) =>
    (await call("createRepository", { token, body: { name, location }, expect: 409 })).body.type;
  assert.equal(await taken(first.name.toUpperCase(), "group/nested"), "urn:aleph:problem:repository-name-taken");
  assert.equal(await taken(`E2E ${unique()}`, "plain"), "urn:aleph:problem:repository-location-taken");
  assert.equal(await taken(first.name, "plain"), "urn:aleph:problem:repository-location-taken");

  const renamed = await call("updateRepository", { token, params: { id: second.id }, body: { name: first.name }, expect: 409 });
  assert.equal(renamed.body.type, "urn:aleph:problem:repository-name-taken");
});

test("the list is searched, sorted and paged", async (t) => {
  const tag = unique();
  const first = await registered(t, "plain", `${tag} c`);
  const second = await registered(t, "bare.git", `${tag} a`);
  const third = await registered(t, "group/nested", `${tag} b`);
  /** @param {{ items: Repository[] }} page */
  const ids = (page) => page.items.map((repository) => repository.id);

  assert.deepEqual(ids(await list({ q: tag })), [first.id, second.id, third.id], "sorted by id unless asked otherwise");
  assert.deepEqual(ids(await list({ q: tag, sort: "name" })), [second.id, third.id, first.id]);
  assert.deepEqual(ids(await list({ q: tag, sort: "-name" })), [first.id, third.id, second.id]);
  const last = await list({ q: tag, page: 2, pageSize: 2 });
  assert.deepEqual([last.total, last.page, last.pageSize, ids(last)], [3, 2, 2, [third.id]]);
  assert.equal((await list({ q: tag, page: 9 })).total, 3);
  assert.equal((await list({ q: `${tag}%` })).total, 0);
});

test("a query outside the declared limits is 400", async () => {
  const { token } = await admin();
  /** @type {Record<string, string | number | string[]>[]} */
  const bad = [{ pageSize: 101 }, { pageSize: 0 }, { page: 0 }, { sort: "location" }, { sort: "createdAt" }, { q: "\0" }, { q: ["a", "b"] }, { sort: ["name", "id"] }, { page: ["1", "1"] }];
  for (const query of bad) await call("listRepositories", { token, query, expect: 400 });
});

test("a repository is renamed, then removed, and its location is free again", async (t) => {
  const { token } = await admin();
  const repository = await registered(t, "group/nested");
  const params = { id: repository.id };
  const name = `E2E ${unique()}`;

  await call("updateRepository", { token, params, body: { name }, expect: 204 });
  assert.deepEqual(identity((await call("getRepository", { token, params, expect: 200 })).body), identity({ ...repository, name }));
  await call("updateRepository", { token, params, body: { name: "  " }, expect: 400 });
  await call("updateRepository", { token, params, rawBody: "{ not json", expect: 400 });

  await call("deleteRepository", { token, params, expect: 204 });
  await call("getRepository", { token, params, expect: 404 });
  await call("updateRepository", { token, params, body: { name }, expect: 404 });
  await call("deleteRepository", { token, params, expect: 404 });
  assert.equal((await list({ q: name })).total, 0);
  const again = await registered(t, "group/nested", name);
  assert.notEqual(again.id, repository.id);
});

/** @param {unknown} answer */
function assertNothingHidden(answer) {
  const text = JSON.stringify(answer);
  for (const hidden of HIDDEN) assert.ok(!text.includes(hidden), `an answer holds ${hidden}`);
}

test("the address of the source is read from the origin, without the user name or secret it holds", async (t) => {
  const { token } = await admin();
  const repository = await registered(t, "plain");
  const params = { id: repository.id };
  // Nothing is read before the first index.
  assert.deepEqual(repository.sourceControl, { choice: "DETECTED" });
  assert.equal((await endedJob(repository.latestJob.id)).status, "SUCCEEDED");

  const read = (await call("getRepository", { token, params, expect: 200 })).body;
  const url = "https://github.com/made-up-org/plain";
  assert.deepEqual(read.sourceControl, { choice: "DETECTED", url, host: "GITHUB", detectedUrl: url, detectedHost: "GITHUB" });
  // Nothing else about the repository holds it either.
  assertNothingHidden(read);
  assertNothingHidden(await list({ pageSize: 100 }));
  assertNothingHidden(await candidates());
  assertNothingHidden((await call("listIndexJobs", { token, params, expect: 200 })).body);
  assertNothingHidden((await call("getRevision", { token, params: { id: read.currentRevision.id }, expect: 200 })).body);
});

test("an origin in the form of SSH is on the web at the same place, its host in lower case", async () => {
  const shared = await sharedRepository();
  // Every signed-in user sees where it is hosted.
  const { token } = await newSession();
  const { sourceControl } = (await call("getRepository", { token, params: { id: shared.id }, expect: 200 })).body;
  const url = "https://github.com/Made-Up-Org/Shop";
  assert.deepEqual(sourceControl, { choice: "DETECTED", url, host: "GITHUB", detectedUrl: url, detectedHost: "GITHUB" });
});

test("an administrator sets another address or switches links off, and what was detected stays", async (t) => {
  const { token } = await admin();
  const repository = await registered(t, "plain");
  const params = { id: repository.id };
  assert.equal((await endedJob(repository.latestJob.id)).status, "SUCCEEDED");
  const detected = { detectedUrl: "https://github.com/made-up-org/plain", detectedHost: "GITHUB" };
  /** @param {Record<string, string | null>} body */
  const set = (body) => call("setRepositorySourceControl", { token, params, body, expect: 204 });
  const shown = async () => (await call("getRepository", { token, params, expect: 200 })).body.sourceControl;

  await set({ choice: "SET", url: "HTTPS://Git.Example.TEST/Group/Repo.git/", host: "GITLAB" });
  const chosen = { choice: "SET", url: "https://git.example.test/Group/Repo", host: "GITLAB", ...detected };
  assert.deepEqual(await shown(), chosen);
  assert.deepEqual((await list({ q: repository.name })).items[0].sourceControl, chosen);
  // A member that is null counts as absent.
  await set({ choice: "NONE", url: null, host: null });
  assert.deepEqual(await shown(), { choice: "NONE", ...detected });
  await set({ choice: "DETECTED" });
  assert.deepEqual(await shown(), { choice: "DETECTED", url: detected.detectedUrl, host: detected.detectedHost, ...detected });
});

test("an address that is not of the stored form is 400, and is not repeated", async (t) => {
  const { token } = await admin();
  const repository = await registered(t, "plain");
  const params = { id: repository.id };
  const [, secret] = HIDDEN;
  const host = "GITHUB";
  const urls = [
    `https://bot:${secret}@github.com/org/repo`,
    `https://${secret}@github.com/org/repo`,
    `javascript:alert('${secret}')`,
    `data:text/plain,${secret}`,
    `https://github.com/org/repo?token=${secret}`,
    `https://github.com/org/repo#${secret}`,
    `https://github.com/${secret}/..`,
    `https://github.com/${secret}\0`,
    `https://github.com:65536/${secret}`,
  ];
  const bodies = [
    ...urls.map((url) => ({ choice: "SET", url, host })),
    { choice: "SET" },
    { choice: "SET", url: "https://example.test/a" },
    { choice: "SET", url: null, host },
    { choice: "SET", host },
    { choice: "SET", url: "https://example.test/a", host: "SVN" },
    { choice: "NONE", url: `https://${secret}@example.test/a` },
    { choice: "DETECTED", host },
    { choice: "OFF" },
    {},
  ];
  for (const body of bodies) {
    const refused = await call("setRepositorySourceControl", { token, params, body, expect: 400 });
    assertNothingHidden(refused.body);
  }
  await call("setRepositorySourceControl", { token, params, rawBody: "{ not json", expect: 400 });
  assert.equal((await call("getRepository", { token, params, expect: 200 })).body.sourceControl.choice, "DETECTED");
});

test("an id that is none is 400, and one nothing has is 404", async () => {
  const { token } = await admin();
  for (const id of BAD_IDS) {
    await call("getRepository", { token, params: { id }, expect: 400 });
    await call("updateRepository", { token, params: { id }, body: { name: "n" }, expect: 400 });
    await call("deleteRepository", { token, params: { id }, expect: 400 });
    await call("setRepositorySourceControl", { token, params: { id }, body: { choice: "NONE" }, expect: 400 });
  }
  await call("getRepository", { token, params: { id: NO_SUCH_ID }, expect: 404 });
  await call("setRepositorySourceControl", { token, params: { id: NO_SUCH_ID }, body: { choice: "NONE" }, expect: 404 });
});

test("without a session everything is 401, before anything else is looked at", async () => {
  const params = { id: "abc" };
  await call("listRepositoryCandidates", { expect: 401 });
  await call("listRepositories", { token: BOGUS_TOKEN, query: { pageSize: 101 }, expect: 401 });
  await call("createRepository", { rawBody: "{ not json", expect: 401 });
  await call("getRepository", { params, expect: 401 });
  await call("updateRepository", { params, rawBody: "{ not json", expect: 401 });
  await call("deleteRepository", { params, expect: 401 });
  await call("setRepositorySourceControl", { params, rawBody: "{ not json", expect: 401 });
});

test("a regular user changes nothing and sees no candidates", async (t) => {
  const repository = await registered(t, "plain");
  const { token } = await newSession();
  const params = { id: repository.id };
  await call("listRepositoryCandidates", { token, expect: 403 });
  await call("createRepository", { token, body: { name: unique(), location: "bare.git" }, expect: 403 });
  await call("createRepository", { token, rawBody: "{ not json", expect: 403 });
  await call("updateRepository", { token, params, body: { name: unique() }, expect: 403 });
  await call("updateRepository", { token, params: { id: "abc" }, rawBody: "{ not json", expect: 403 });
  await call("deleteRepository", { token, params, expect: 403 });
  await call("setRepositorySourceControl", { token, params, body: { choice: "NONE" }, expect: 403 });
  await call("setRepositorySourceControl", { token, params: { id: "abc" }, rawBody: "{ not json", expect: 403 });
  assert.deepEqual(identity((await call("getRepository", { token, params, expect: 200 })).body), identity(repository));
});
