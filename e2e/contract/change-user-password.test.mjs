// changeUserPassword: 204, 400, 401, 403, 404.
import test from "node:test";
import {
  admin,
  BAD_IDS,
  call,
  deletedUser,
  NO_SUCH_ID,
  newPassword,
  newSession,
  newUser,
  signIn,
} from "./support.mjs";

/**
 * @param {{ id: number, token: string }} user
 * @param {number} expect
 */
const useSession = (user, expect) => call("getUser", { token: user.token, params: { id: user.id }, expect });

test("changing your own password ends every session and replaces the password", async () => {
  const user = await newSession();
  const other = await signIn(user.email, user.password);
  const password = newPassword();

  await call("changeUserPassword", {
    token: user.token,
    params: { id: user.id },
    body: { password, currentPassword: user.password },
    expect: 204,
  });

  await useSession(user, 401);
  await useSession({ id: user.id, token: other.token }, 401);
  await call("login", { body: { email: user.email, password: user.password }, expect: 401 });
  await signIn(user.email, password);
});

test("an administrator resets another user's password without knowing it", async () => {
  const { token } = await admin();
  const user = await newSession();
  const password = newPassword();
  await call("changeUserPassword", { token, params: { id: user.id }, body: { password }, expect: 204 });
  await useSession(user, 401);
  await signIn(user.email, password);
});

test("a password outside the rules is 400 and changes nothing", async () => {
  const user = await newSession();
  const params = { id: user.id };
  const currentPassword = user.password;
  await call("changeUserPassword", {
    token: user.token,
    params,
    body: { password: "123456789", currentPassword },
    expect: 400,
  });

  const { token } = await admin();
  for (const body of [{ password: "p".repeat(1025) }, {}]) {
    await call("changeUserPassword", { token, params, body, expect: 400 });
  }
  await call("changeUserPassword", { token, params, rawBody: "{ not json", expect: 400 });
  for (const id of BAD_IDS) {
    await call("changeUserPassword", { token, params: { id }, body: { password: newPassword() }, expect: 400 });
  }
  await useSession(user, 200);
  await signIn(user.email, currentPassword);
});

test("changing a password without a session is 401, before the body is looked at", async () => {
  await call("changeUserPassword", { params: { id: NO_SUCH_ID }, rawBody: "{ not json", expect: 401 });
});

test("a user may not change another's password", async () => {
  const { token } = await newSession();
  const other = await newUser();
  await call("changeUserPassword", {
    token,
    params: { id: other.id },
    body: { password: newPassword(), currentPassword: other.password },
    expect: 403,
  });
  await signIn(other.email, other.password);
});

for (const [who, roles] of /** @type {const} */ ([
  ["a user", []],
  ["an administrator", ["ADMIN"]],
])) {
  test(`${who} needs the current password to change their own`, async () => {
    const user = await newSession({ roles: [...roles] });
    const params = { id: user.id };
    const password = newPassword();
    await call("changeUserPassword", { token: user.token, params, body: { password }, expect: 403 });
    await call("changeUserPassword", {
      token: user.token,
      params,
      body: { password, currentPassword: "not the password" },
      expect: 403,
    });
    await useSession(user, 200);
    await signIn(user.email, user.password);
  });
}

test("changing the password of a deleted account is 404", async () => {
  const { token } = await admin();
  const gone = await deletedUser();
  await call("changeUserPassword", { token, params: { id: gone.id }, body: { password: newPassword() }, expect: 404 });
});
