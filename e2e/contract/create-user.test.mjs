// createUser: 201, 400, 401, 403, 409.
import assert from "node:assert/strict";
import test from "node:test";
import {
  admin,
  BASE_URL,
  call,
  deletedUser,
  newEmail,
  newPassword,
  newSession,
  newUser,
  readUser,
  signIn,
  unique,
} from "./support.mjs";

/** A valid request for an account nobody has yet. */
const account = () => ({ name: `E2E ${unique()}`, email: newEmail(), password: newPassword() });

/** @param {string} email */
async function accountsWith(email) {
  const { token } = await admin();
  return (await call("listUsers", { token, query: { email }, expect: 200 })).body.total;
}

test("a created account is returned without its password, at its Location", async () => {
  const { token } = await admin();
  const request = account();
  const created = await call("createUser", {
    token,
    body: { ...request, email: request.email.toUpperCase() },
    expect: 201,
  });

  const { id } = created.body;
  assert.deepEqual(created.body, { id, name: request.name, email: request.email, roles: [], language: "en" });
  const location = created.headers.get("location");
  assert.ok(location, "201 carries a Location header");
  assert.equal(new URL(location, BASE_URL).pathname, `/api/v1/users/${id}`);
  assert.deepEqual(await readUser(id), created.body);
  await signIn(request.email, request.password);
});

test("roles and language are taken from the request", async () => {
  const user = await newUser({ roles: ["ADMIN"], language: "pl" });
  const stored = await readUser(user.id);
  assert.deepEqual([stored.roles, stored.language], [["ADMIN"], "pl"]);
  assert.deepEqual((await signIn(user.email, user.password)).roles, ["ADMIN"]);
});

test("a deleted account frees its email", async () => {
  const gone = await deletedUser();
  const { token } = await admin();
  await call("createUser", { token, body: { ...account(), email: gone.email }, expect: 201 });
});

test("an invalid account is 400 and is not created", async () => {
  const { token } = await admin();
  /** @type {Record<string, unknown>[]} */
  const bad = [
    { name: "" },
    { name: "   " },
    { name: "n".repeat(51) },
    { name: "a\u202eb" },
    { name: "a\u200bb" },
    { name: "\u200d" },
    { name: undefined },
    { password: "123456789" },
    { password: "p".repeat(1025) },
    { password: undefined },
    { roles: ["USER"] },
    { language: "de" },
  ];
  for (const change of bad) {
    const request = { ...account(), ...change };
    await call("createUser", { token, body: request, expect: 400 });
    assert.equal(await accountsWith(request.email), 0, `created despite ${Object.keys(change)}`);
  }
  await call("createUser", { token, body: { ...account(), email: undefined }, expect: 400 });
  await call("createUser", { token, body: { ...account(), email: `${"a".repeat(250)}@e2e.test` }, expect: 400 });
  await call("createUser", { token, rawBody: "{ not json", expect: 400 });
});

test("creating without a session is 401, before the body is looked at", async () => {
  await call("createUser", { rawBody: "{ not json", expect: 401 });
});

test("a regular user may not create, before the body is looked at", async () => {
  const { token } = await newSession();
  const request = account();
  await call("createUser", { token, body: { ...request, roles: ["ADMIN"] }, expect: 403 });
  await call("createUser", { token, rawBody: "{ not json", expect: 403 });
  assert.equal(await accountsWith(request.email), 0);
});

test("an email an active account holds is 409, whatever its case", async () => {
  const { token } = await admin();
  const taken = await newUser();
  await call("createUser", { token, body: { ...account(), email: taken.email }, expect: 409 });
  await call("createUser", { token, body: { ...account(), email: ` ${taken.email.toUpperCase()} ` }, expect: 409 });
});
