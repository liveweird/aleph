// updateUser: 204, 400, 401, 403, 404, 409. Demoting the last active administrator is a 409 too,
// but only the seed administrator could ever be the last one, so the server's database tests cover
// that rule.
import assert from "node:assert/strict";
import test from "node:test";
import {
  admin,
  BAD_IDS,
  call,
  deletedUser,
  NO_SUCH_ID,
  newEmail,
  newSession,
  newUser,
  readUser,
  signIn,
  unique,
} from "./support.mjs";

/** @param {{ name: string, email: string, roles: string[] }} user */
const asRequest = ({ name, email, roles }) => ({ name, email, roles });

/**
 * @param {number} id
 * @param {unknown} body
 * @param {number} expect
 */
async function update(id, body, expect) {
  const { token } = await admin();
  await call("updateUser", { token, params: { id }, body, expect });
}

/**
 * @param {{ id: number, token: string }} user
 * @param {number} expect
 */
const useSession = (user, expect) => call("getUser", { token: user.token, params: { id: user.id }, expect });

test("an unchanged account or a new name keeps the user's sessions", async () => {
  const user = await newSession({ language: "pl" });
  await update(user.id, asRequest(user), 204);
  await useSession(user, 200);

  const name = `Renamed ${unique()}`;
  await update(user.id, { ...asRequest(user), name }, 204);
  assert.deepEqual(await readUser(user.id), { id: user.id, name, email: user.email, roles: [], language: "pl" });
  await useSession(user, 200);
});

test("a new email ends the user's sessions", async () => {
  const user = await newSession();
  const email = newEmail();
  await update(user.id, { ...asRequest(user), email: email.toUpperCase() }, 204);
  assert.equal((await readUser(user.id)).email, email);
  await useSession(user, 401);
  await signIn(email, user.password);
});

test("a role change ends the user's sessions", async () => {
  const user = await newSession();
  await update(user.id, { ...asRequest(user), roles: ["ADMIN"] }, 204);
  await useSession(user, 401);
  const promoted = await signIn(user.email, user.password);
  assert.deepEqual(promoted.roles, ["ADMIN"]);

  await update(user.id, asRequest(user), 204);
  await call("listUsers", { token: promoted.token, expect: 401 });
});

test("an invalid update is 400 and changes nothing", async () => {
  const user = await newUser();
  const before = await readUser(user.id);
  const bad = [
    { name: user.name, email: user.email },
    { ...asRequest(user), name: "" },
    { ...asRequest(user), name: "n".repeat(51) },
    { ...asRequest(user), roles: ["USER"] },
  ];
  for (const body of bad) await update(user.id, body, 400);
  const { token } = await admin();
  await call("updateUser", { token, params: { id: user.id }, rawBody: "{ not json", expect: 400 });
  assert.deepEqual(await readUser(user.id), before);

  for (const id of BAD_IDS) await call("updateUser", { token, params: { id }, body: asRequest(user), expect: 400 });
});

test("updating without a session is 401, before the body is looked at", async () => {
  await call("updateUser", { params: { id: NO_SUCH_ID }, rawBody: "{ not json", expect: 401 });
});

test("a regular user may not update, not even themself", async () => {
  const user = await newSession();
  const params = { id: user.id };
  const body = { ...asRequest(user), roles: ["ADMIN"] };
  await call("updateUser", { token: user.token, params, body, expect: 403 });
  await call("updateUser", { token: user.token, params, rawBody: "{ not json", expect: 403 });
  assert.deepEqual((await readUser(user.id)).roles, []);
});

test("updating a deleted account is 404", async () => {
  const gone = await deletedUser();
  await update(gone.id, asRequest(gone), 404);
});

test("taking another account's email is 409", async () => {
  const taken = await newUser();
  const user = await newUser();
  await update(user.id, { ...asRequest(user), email: taken.email.toUpperCase() }, 409);
  assert.equal((await readUser(user.id)).email, user.email);
});
