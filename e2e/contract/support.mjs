/**
 * What the contract tests share. Every test makes its own accounts; the seed administrator only
 * signs in and is never changed, locked out or signed out.
 */
import { randomUUID } from "node:crypto";
import { appendFileSync } from "node:fs";
import { setTimeout as pause } from "node:timers/promises";
import { createContract, loadSpec } from "./conformance.mjs";

export const BASE_URL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:8098";
export const ADMIN_EMAIL = "admin@aleph.local";
/** An id no account has: int32's largest. */
export const NO_SUCH_ID = 2_147_483_647;
export const BOGUS_TOKEN = "not-a-session-token";
/** Values the contract calls a bad id: not only digits, a leading zero or out of range. */
export const BAD_IDS = ["abc", "-1", "+5", "05", "2147483648"];
/** The fixture folder whose repository every test may read and none changes or removes. */
export const SHARED_LOCATION = "shared";
/** The fixture folder of the repository whose files change together. Read, never changed, as `shared`. */
export const HABITS_LOCATION = "habits";
/** The fixture folder of the repository in which one file is used by many and keeps changing. Read, never changed. */
export const HUB_LOCATION = "hub";
export const MIXED_LOCATION = "mixed";
export const MAVEN_LOCATION = "maven";
export const TABLES_LOCATION = "tables";
export const ENDPOINTS_LOCATION = "endpoints";
/** The fixture folder of the repository that index-jobs.test.mjs registers and changes. */
export const SCRATCH_LOCATION = "scratch";

const coverageFile = process.env.CONTRACT_COVERAGE_FILE;

export const { call } = createContract({
  spec: loadSpec(),
  baseUrl: BASE_URL,
  record: (operationId, status) => {
    if (coverageFile) appendFileSync(coverageFile, `${operationId} ${status}\n`);
  },
});

export const unique = () => randomUUID().replaceAll("-", "").slice(0, 12);
export const newEmail = () => `${unique()}@e2e.test`;
export const newPassword = () => `pw-${randomUUID()}`;

/**
 * @param {string} email
 * @param {string} password
 * @returns {Promise<{ token: string, userId: number, roles: string[], language: string, expiresAt: number, sessionId: string }>}
 */
export async function signIn(email, password) {
  const answer = await call("login", { body: { email, password }, expect: 200 });
  return answer.body;
}

/** @type {ReturnType<typeof signIn> | undefined} */
let adminSession;

/** The seed administrator's session, opened once per test file. */
export function admin() {
  const password = process.env.ADMIN_INITIAL_PASSWORD;
  if (!password) throw new Error("ADMIN_INITIAL_PASSWORD is not set: run the suite with `make test-contract`");
  adminSession ??= signIn(ADMIN_EMAIL, password);
  return adminSession;
}

/**
 * Creates a throwaway account.
 *
 * @param {{ name?: string, roles?: string[], language?: string }} [settings]
 */
export async function newUser({ name = `E2E ${unique()}`, roles = [], language } = {}) {
  const account = { name, email: newEmail(), password: newPassword(), roles };
  const { token } = await admin();
  const created = await call("createUser", {
    token,
    body: { ...account, ...(language === undefined ? {} : { language }) },
    expect: 201,
  });
  return { ...account, id: /** @type {number} */ (created.body.id) };
}

/**
 * Creates a throwaway account and signs it in.
 *
 * @param {Parameters<typeof newUser>[0]} [settings]
 */
export async function newSession(settings) {
  const user = await newUser(settings);
  const { token } = await signIn(user.email, user.password);
  return { ...user, token };
}

/** An account that existed and was deleted, so a 404 for it cannot come from a missing route. */
export async function deletedUser() {
  const user = await newSession();
  const { token } = await admin();
  await call("deleteUser", { token, params: { id: user.id }, expect: 204 });
  return user;
}

/**
 * @param {number} id
 * @returns {Promise<{ id: number, name: string, email: string, roles: string[], language: string }>}
 */
export async function readUser(id) {
  const { token } = await admin();
  return (await call("getUser", { token, params: { id }, expect: 200 })).body;
}

/**
 * Waits for the worker to have looked at the folder of fixtures: it does at its start, then every
 * minute.
 *
 * @param {string} location
 */
export async function candidate(location) {
  const { token } = await admin();
  for (let second = 0; second < 70; second += 1) {
    const { body } = await call("listRepositoryCandidates", { token, expect: 200 });
    if (body.items.some((/** @type {{ location: string }} */ item) => item.location === location)) return;
    await pause(1000);
  }
  throw new Error(`The worker lists no folder "${location}"`);
}

/**
 * Waits until the worker has ended a job.
 *
 * @param {number} id
 * @returns {Promise<any>} The job as it ended.
 */
export async function endedJob(id) {
  const { token } = await admin();
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const { body } = await call("getIndexJob", { token, params: { id }, expect: 200 });
    if (body.status !== "PENDING" && body.status !== "RUNNING") return body;
    await pause(100);
  }
  throw new Error(`Index job ${id} did not end within a minute`);
}

/** @param {string} location */
export async function repositoryAt(location) {
  const { token } = await admin();
  const { body } = await call("listRepositories", { token, query: { pageSize: 100 }, expect: 200 });
  return body.items.find((/** @type {{ location: string }} */ repository) => repository.location === location);
}

/** The repository of the shared fixture, once it has a revision. */
export const sharedRepository = () => indexedRepository(SHARED_LOCATION);

/** The repository whose files change together, once it has a revision. */
export const habitsRepository = () => indexedRepository(HABITS_LOCATION);

/** The repository in which one file is used by many and keeps changing, once it has a revision. */
export const hubRepository = () => indexedRepository(HUB_LOCATION);

/** The repository with a Kotlin server and a web app, once it has a revision. */
export const mixedRepository = () => indexedRepository(MIXED_LOCATION);

/** The repository of a Maven build with Java and Kotlin in one package, once it has a revision. */
export const mavenRepository = () => indexedRepository(MAVEN_LOCATION);

/** The repository whose code declares and uses tables, once it has a revision. */
export const tablesRepository = () => indexedRepository(TABLES_LOCATION);

/** The repository whose code serves endpoints that use tables, once it has a revision. */
export const endpointsRepository = () => indexedRepository(ENDPOINTS_LOCATION);

/**
 * A repository that tests only read, registered by whoever asks first, once it has a revision.
 * Test files run side by side, so the registration may be someone else's.
 *
 * @param {string} location
 * @returns {Promise<any>} The repository as `getRepository` answers it.
 */
async function indexedRepository(location) {
  const { token } = await admin();
  let found = await repositoryAt(location);
  if (!found) {
    await candidate(location);
    const made = await call("createRepository", { token, body: { name: `E2E ${location}`, location } });
    found = made.status === 201 ? made.body : await repositoryAt(location);
    if (!found) throw new Error(`The repository ${location} was not registered: ${made.status}`);
  }
  if (!found.currentRevision) {
    const job = await endedJob(found.latestJob.id);
    if (job.status !== "SUCCEEDED") throw new Error(`The repository ${location} was not indexed: ${job.status} ${job.errorCode ?? ""}`);
  }
  return (await call("getRepository", { token, params: { id: found.id }, expect: 200 })).body;
}
