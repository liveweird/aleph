// login: 200, 400, 401, 429. Failed sign-ins only ever use throwaway or unknown accounts.
import assert from "node:assert/strict";
import test from "node:test";
import { admin, call, deletedUser, newEmail, newPassword, newUser, signIn } from "./support.mjs";

/** The contract's default for `LOGIN_LOCKOUT_THRESHOLD`. */
const LOCKOUT_THRESHOLD = 5;

/**
 * @param {string} email
 * @param {string} password
 * @param {number} expect
 */
const attempt = (email, password, expect) => call("login", { body: { email, password }, expect });

/**
 * @param {string} email
 * @param {number} times
 */
async function failSignIn(email, times) {
  for (let i = 0; i < times; i++) await attempt(email, "not the password", 401);
}

test("the seed administrator signs in", async () => {
  const session = await admin();
  assert.ok(session.roles.includes("ADMIN"));
  assert.ok(session.expiresAt > Date.now(), "expiresAt is in the future, in epoch milliseconds");
  assert.notEqual(session.token, "");
  assert.notEqual(session.sessionId, "");
});

test("a regular user signs in with no additional role and their own language", async () => {
  const user = await newUser({ language: "pl" });
  const session = await signIn(user.email, user.password);
  assert.equal(session.userId, user.id);
  assert.deepEqual(session.roles, []);
  assert.equal(session.language, "pl");
});

test("each sign-in opens its own session", async () => {
  const user = await newUser();
  const first = await signIn(user.email, user.password);
  const second = await signIn(user.email, user.password);
  assert.ok(first.token !== second.token, "two sign-ins got the same token");
  assert.ok(first.sessionId !== second.sessionId, "two sign-ins got the same sessionId");
});

test("a request that is not a valid login is 400", async () => {
  await call("login", { body: { email: newEmail() }, expect: 400 });
  await call("login", { body: { password: newPassword() }, expect: 400 });
  await call("login", { rawBody: "{ not json", expect: 400 });
  await call("login", { body: { email: `${"a".repeat(250)}@e2e.test`, password: newPassword() }, expect: 400 });
});

test("an unknown email and a wrong password get one identical 401", async () => {
  const user = await newUser();
  const wrong = await attempt(user.email, "not the password", 401);
  const unknown = await attempt(newEmail(), "not the password", 401);
  assert.deepEqual(unknown.body, wrong.body);
});

test("a deleted account cannot sign in", async () => {
  const user = await deletedUser();
  await attempt(user.email, user.password, 401);
});

test("repeated failures lock the account, even against the right password", async () => {
  const user = await newUser();
  await failSignIn(user.email, LOCKOUT_THRESHOLD);
  await attempt(user.email, "not the password", 429);
  await attempt(user.email, user.password, 429);
});

test("an unknown email is locked the same way", async () => {
  const email = newEmail();
  await failSignIn(email, LOCKOUT_THRESHOLD);
  await attempt(email, "not the password", 429);
});

test("a successful sign-in resets the failure count", async () => {
  const user = await newUser();
  await failSignIn(user.email, LOCKOUT_THRESHOLD - 1);
  await signIn(user.email, user.password);
  await failSignIn(user.email, LOCKOUT_THRESHOLD - 1);
  await signIn(user.email, user.password);
});
