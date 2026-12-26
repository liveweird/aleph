// deleteUser: 204, 400, 401, 403, 404. Deleting the last administrator cannot happen: the caller is an
// active one and cannot delete themself.
import test from "node:test";
import { admin, BAD_IDS, call, NO_SUCH_ID, newSession, newUser, readUser } from "./support.mjs";

test("a deleted account is gone and its sessions end", async () => {
  const { token } = await admin();
  const user = await newSession();
  const params = { id: user.id };

  await call("deleteUser", { token, params, expect: 204 });

  await call("getUser", { token, params, expect: 404 });
  await call("getUser", { token: user.token, params, expect: 401 });
  await call("login", { body: { email: user.email, password: user.password }, expect: 401 });
  await call("deleteUser", { token, params, expect: 404 });
});

test("an id that is not a number in range is 400", async () => {
  const { token } = await admin();
  for (const id of BAD_IDS) await call("deleteUser", { token, params: { id }, expect: 400 });
});

test("deleting without a session is 401", async () => {
  await call("deleteUser", { params: { id: NO_SUCH_ID }, expect: 401 });
});

test("a regular user may not delete", async () => {
  const { token } = await newSession();
  const other = await newUser();
  await call("deleteUser", { token, params: { id: other.id }, expect: 403 });
  await readUser(other.id);
});

test("an administrator may not delete themself", async () => {
  const self = await newSession({ roles: ["ADMIN"] });
  await call("deleteUser", { token: self.token, params: { id: self.id }, expect: 403 });
  await readUser(self.id);
});
