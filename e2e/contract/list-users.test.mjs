// listUsers: 200, 400, 401, 403. Other test files create accounts at the same time, so every
// assertion about rows filters on a name only this file uses.
import assert from "node:assert/strict";
import test from "node:test";
import { admin, BOGUS_TOKEN, call, deletedUser, newSession, newUser, unique } from "./support.mjs";

/** @param {Record<string, string | number>} query */
async function list(query) {
  const { token } = await admin();
  return (await call("listUsers", { token, query, expect: 200 })).body;
}

/** @param {{ items: { id: number }[] }} page */
const ids = (page) => page.items.map((user) => user.id);

test("the list is filtered, sorted and paged", async () => {
  const tag = unique();
  const first = await newUser({ name: `${tag} c` });
  const second = await newUser({ name: `${tag} a`, roles: ["ADMIN"] });
  const third = await newUser({ name: `${tag} b` });

  const all = await list({ name: tag.toUpperCase() });
  assert.equal(all.total, 3);
  assert.equal(all.page, 1);
  assert.equal(all.pageSize, 20);
  assert.deepEqual(ids(all), [first.id, second.id, third.id], "sorted by id unless asked otherwise");

  assert.deepEqual(ids(await list({ name: tag, sort: "name" })), [second.id, third.id, first.id]);
  assert.deepEqual(ids(await list({ name: tag, sort: "-name" })), [first.id, third.id, second.id]);
  assert.deepEqual(ids(await list({ name: tag, sort: "-id" })), [third.id, second.id, first.id]);

  const last = await list({ name: tag, page: 2, pageSize: 2 });
  assert.deepEqual([last.total, last.page, last.pageSize], [3, 2, 2]);
  assert.deepEqual(ids(last), [third.id]);

  assert.deepEqual(ids(await list({ email: first.email.toUpperCase() })), [first.id]);
  assert.deepEqual(ids(await list({ name: tag, role: "ADMIN" })), [second.id]);
  assert.deepEqual(ids(await list({ name: tag, role: "USER" })), [first.id, third.id]);
});

test("a filter takes its wildcards literally", async () => {
  const tag = unique();
  await newUser({ name: `${tag} plain` });
  assert.equal((await list({ name: `${tag}%` })).total, 0);
  assert.equal((await list({ name: `${tag}_plain` })).total, 0);
});

test("a deleted account is not listed", async () => {
  const user = await deletedUser();
  assert.equal((await list({ email: user.email })).total, 0);
});

test("a query outside the declared limits is 400", async () => {
  const { token } = await admin();
  /** @type {Record<string, string | number | string[]>[]} */
  const bad = [
    { pageSize: 101 },
    { pageSize: 0 },
    { page: 0 },
    { page: "one" },
    { sort: "roles" },
    { sort: "password" },
    { role: "BOGUS" },
    // No list takes a parameter twice.
    { page: ["1", "1"] },
    { pageSize: ["5", "10"] },
    { sort: ["name", "email"] },
    { name: ["a", "b"] },
    { email: ["a", "a"] },
    { role: ["ADMIN", "USER"] },
  ];
  for (const query of bad) await call("listUsers", { token, query, expect: 400 });
});

test("listing without a session is 401, whatever the query", async () => {
  await call("listUsers", { expect: 401 });
  await call("listUsers", { token: BOGUS_TOKEN, query: { pageSize: 101 }, expect: 401 });
});

test("a regular user may not list, whatever the query", async () => {
  const { token } = await newSession();
  await call("listUsers", { token, expect: 403 });
  await call("listUsers", { token, query: { pageSize: 101 }, expect: 403 });
});
