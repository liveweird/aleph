// getUser: 200, 400, 401, 403, 404.
import assert from "node:assert/strict";
import test from "node:test";
import { admin, BAD_IDS, BOGUS_TOKEN, call, deletedUser, NO_SUCH_ID, newSession, newUser } from "./support.mjs";

test("an administrator reads any account, a user reads their own", async () => {
  const user = await newSession();
  const expected = { id: user.id, name: user.name, email: user.email, roles: [], language: "en" };
  for (const { token } of [await admin(), user]) {
    const answer = await call("getUser", { token, params: { id: user.id }, expect: 200 });
    assert.deepEqual(answer.body, expected);
  }
});

test("an id that is not a number in range is 400", async () => {
  const { token } = await admin();
  for (const id of BAD_IDS) await call("getUser", { token, params: { id }, expect: 400 });
});

test("reading without a session is 401", async () => {
  await call("getUser", { params: { id: NO_SUCH_ID }, expect: 401 });
  await call("getUser", { token: BOGUS_TOKEN, params: { id: NO_SUCH_ID }, expect: 401 });
});

test("a user reading another id gets the same 403 whether or not it exists", async () => {
  const { token } = await newSession();
  const other = await newUser();
  await call("getUser", { token, params: { id: other.id }, expect: 403 });
  await call("getUser", { token, params: { id: NO_SUCH_ID }, expect: 403 });
});

test("a deleted or unknown account is 404", async () => {
  const { token } = await admin();
  const gone = await deletedUser();
  await call("getUser", { token, params: { id: gone.id }, expect: 404 });
  await call("getUser", { token, params: { id: NO_SUCH_ID }, expect: 404 });
});
