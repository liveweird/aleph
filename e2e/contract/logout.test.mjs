// logout: 204, 401.
import test from "node:test";
import { BOGUS_TOKEN, call, newSession, signIn } from "./support.mjs";

test("logout ends this session and no other", async () => {
  const user = await newSession();
  const other = await signIn(user.email, user.password);
  const own = { params: { id: user.id } };

  await call("logout", { token: user.token, expect: 204 });

  await call("getUser", { ...own, token: user.token, expect: 401 });
  await call("logout", { token: user.token, expect: 401 });
  await call("getUser", { ...own, token: other.token, expect: 200 });
});

test("logout without a session is 401", async () => {
  await call("logout", { expect: 401 });
  await call("logout", { token: BOGUS_TOKEN, expect: 401 });
});
