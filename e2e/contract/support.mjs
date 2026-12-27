/**
 * What the contract tests share. Every test makes its own accounts; the seed administrator only
 * signs in and is never changed, locked out or signed out.
 */
import { randomUUID } from "node:crypto";
import { appendFileSync } from "node:fs";
import { createContract, loadSpec } from "./conformance.mjs";

export const BASE_URL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:8098";
export const ADMIN_EMAIL = "admin@aleph.local";
/** An id no account has: int32's largest. */
export const NO_SUCH_ID = 2_147_483_647;
export const BOGUS_TOKEN = "not-a-session-token";
/** Values the contract calls a bad id: not only digits, a leading zero or out of range. */
export const BAD_IDS = ["abc", "-1", "+5", "05", "2147483648"];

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
