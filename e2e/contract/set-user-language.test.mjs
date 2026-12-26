// setUserLanguage: 204, 400, 401, 403, 404.
import assert from "node:assert/strict";
import test from "node:test";
import { admin, BAD_IDS, call, deletedUser, NO_SUCH_ID, newSession, newUser, readUser, signIn } from "./support.mjs";

test("a user sets their own language, which keeps the session and rides the next sign-in", async () => {
  const user = await newSession();
  const request = { token: user.token, params: { id: user.id }, body: { language: "pl" }, expect: 204 };
  await call("setUserLanguage", request);
  await call("setUserLanguage", request);
  const own = await call("getUser", { token: user.token, params: { id: user.id }, expect: 200 });
  assert.equal(own.body.language, "pl");
  assert.equal((await signIn(user.email, user.password)).language, "pl");
});

test("an administrator sets another user's language", async () => {
  const { token } = await admin();
  const user = await newUser();
  await call("setUserLanguage", { token, params: { id: user.id }, body: { language: "pl" }, expect: 204 });
  assert.equal((await readUser(user.id)).language, "pl");
});

test("an unsupported or missing language is 400", async () => {
  const user = await newSession();
  const params = { id: user.id };
  for (const body of [{ language: "de" }, { language: null }, {}]) {
    await call("setUserLanguage", { token: user.token, params, body, expect: 400 });
  }
  await call("setUserLanguage", { token: user.token, params, rawBody: "{ not json", expect: 400 });
  assert.equal((await readUser(user.id)).language, "en");

  const { token } = await admin();
  for (const id of BAD_IDS) {
    await call("setUserLanguage", { token, params: { id }, body: { language: "pl" }, expect: 400 });
  }
});

test("setting a language without a session is 401, before the body is looked at", async () => {
  await call("setUserLanguage", { params: { id: NO_SUCH_ID }, rawBody: "{ not json", expect: 401 });
});

test("a user may not set another's language, before the body is looked at", async () => {
  const { token } = await newSession();
  const other = await newUser();
  const params = { id: other.id };
  await call("setUserLanguage", { token, params, body: { language: "pl" }, expect: 403 });
  await call("setUserLanguage", { token, params, body: { language: "de" }, expect: 403 });
  assert.equal((await readUser(other.id)).language, "en");
});

test("the language of a deleted account is 404", async () => {
  const { token } = await admin();
  const gone = await deletedUser();
  await call("setUserLanguage", { token, params: { id: gone.id }, body: { language: "pl" }, expect: 404 });
});
