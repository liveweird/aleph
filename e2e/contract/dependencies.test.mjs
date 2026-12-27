// listElementDependencies, listDependencySites and listUnresolvedReferences: 200, 400, 401, 404.
// They read the revision of the shared fixture (fixtures/shared), where the class Book extends the
// class Item.
import assert from "node:assert/strict";
import test from "node:test";
import { admin, BAD_IDS, call, NO_SUCH_ID, newSession, sharedRepository } from "./support.mjs";

/** @returns {Promise<{ id: number, source: number, target: number }>} The revision, the class and the one it extends. */
async function fixture() {
  const id = (await sharedRepository()).currentRevision.id;
  const { token } = await admin();
  /** @param {string} name */
  const named = async (name) => {
    const { body } = await call("listElements", { token, params: { id }, query: { q: name, category: "TYPE", pageSize: 100 }, expect: 200 });
    return body.items.find((/** @type {{ name: string }} */ item) => item.name === name).id;
  };
  return { id, source: await named("Book"), target: await named("Item") };
}

test("what an element depends on is listed, with the places that say so", async () => {
  const { id, source, target } = await fixture();
  const { token } = await newSession();
  const params = { id, elementId: source };
  const { body } = await call("listElementDependencies", { token, params, query: { direction: "OUTGOING" }, expect: 200 });
  assert.equal(body.level, "DECLARATION");
  const row = body.items.find((/** @type {{ element: { id: number } }} */ one) => one.element.id === target);
  assert.ok(row, "the class depends on the one it extends");

  const query = { level: body.level, sourceId: source, targetId: target };
  const places = (await call("listDependencySites", { token, params: { id }, query, expect: 200 })).body;
  assert.deepEqual(places.totals, row.totals);
  assert.ok(places.items.length > 0);
  assert.equal(places.items[0].path, "core/src/main/kotlin/shop/core/Book.kt");
});

test("the names that could not be bound are listed", async () => {
  const { id } = await fixture();
  const { token } = await newSession();
  const { body } = await call("listUnresolvedReferences", { token, params: { id }, query: { sort: "name" }, expect: 200 });
  assert.equal(body.items.length, Math.min(body.total, body.pageSize));
});

test("dependencies and names that are not there are 404, a bad id or query 400, and no session 401", async () => {
  const { id, source, target } = await fixture();
  const { token } = await admin();
  const outgoing = { direction: "OUTGOING" };
  const pair = { level: "DECLARATION", sourceId: source, targetId: target };
  for (const bad of BAD_IDS) {
    await call("listElementDependencies", { token, params: { id, elementId: bad }, query: outgoing, expect: 400 });
    await call("listDependencySites", { token, params: { id: bad }, query: pair, expect: 400 });
    await call("listUnresolvedReferences", { token, params: { id: bad }, expect: 400 });
  }
  await call("listElementDependencies", { token, params: { id, elementId: NO_SUCH_ID }, query: outgoing, expect: 404 });
  await call("listDependencySites", { token, params: { id: NO_SUCH_ID }, query: pair, expect: 404 });
  await call("listUnresolvedReferences", { token, params: { id: NO_SUCH_ID }, expect: 404 });
  await call("listElementDependencies", { token, params: { id, elementId: source }, expect: 400 });
  await call("listDependencySites", { token, params: { id }, query: { level: "FILE" }, expect: 400 });
  await call("listUnresolvedReferences", { token, params: { id }, query: { reason: "OTHER" }, expect: 400 });
  await call("listElementDependencies", { params: { id, elementId: source }, query: outgoing, expect: 401 });
  await call("listDependencySites", { params: { id }, query: pair, expect: 401 });
  await call("listUnresolvedReferences", { params: { id }, expect: 401 });
});
