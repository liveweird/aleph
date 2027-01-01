// listKinds: 200, 401. listElements, getElement, locateElement, listElementCommits and getGraph: 200, 400, 401, 404.
// They read the revision of the shared fixture (fixtures/shared), where the class of Book.kt extends the class of
// Item.kt.
import assert from "node:assert/strict";
import test from "node:test";
import { KEYS, SUMMARY } from "../fixtures/shared.expected.mjs";
import { admin, BAD_IDS, call, NO_SUCH_ID, newSession, sharedRepository } from "./support.mjs";

/** @returns {Promise<number>} The revision of the shared repository. */
const revision = async () => (await sharedRepository()).currentRevision.id;

test("the kinds of every plugin are listed, to everybody", async () => {
  const { token } = await newSession();
  const { body } = await call("listKinds", { token, expect: 200 });
  assert.ok(body.elementKinds.length > 0 && body.dependencyKinds.length > 0);
  const tables = body.elementKinds.filter((/** @type {{ table: boolean }} */ one) => one.table);
  assert.deepEqual(tables.map((/** @type {{ kind: string }} */ one) => one.kind).sort(), ["exposed.table", "jakarta.table"]);
  const endpoints = body.elementKinds.filter((/** @type {{ endpoint: boolean }} */ one) => one.endpoint);
  assert.deepEqual(endpoints.map((/** @type {{ kind: string }} */ one) => one.kind).sort(), [
    "jakarta.endpoint",
    "ktor.endpoint",
    "spring.endpoint",
  ]);
  await call("listKinds", { expect: 401 });
});

test("the elements of a revision are searched, and one is described with what is around it", async () => {
  const { token } = await newSession();
  const id = await revision();
  const types = (await call("listElements", { token, params: { id }, query: { q: "book", category: "TYPE" }, expect: 200 })).body;
  const book = types.items.find((/** @type {{ name: string }} */ item) => item.name === "Book");
  assert.ok(book, "the class is found by a part of its name, in any case");

  const { body } = await call("getElement", { token, params: { id, elementId: book.id }, expect: 200 });
  assert.equal(body.path, "core/src/main/kotlin/shop/core/Book.kt");
  assert.equal(body.referencesRead, true);
  assert.equal(body.ancestors.at(-1).name, "Book.kt");
  assert.ok(body.dependsOn.exact > 0, "it extends the other class");
});

test("an element is found again by the keys it gives", async () => {
  const { token } = await newSession();
  const id = await revision();
  for (const [place, { key, fileKey, qualifiedName }] of Object.entries(KEYS)) {
    const body = fileKey === undefined ? { key } : { key, fileKey };
    const found = (await call("locateElement", { token, params: { id }, body, expect: 200 })).body;
    assert.equal(found.element?.qualifiedName, qualifiedName, place);
    assert.equal(found.file?.qualifiedName, fileKey?.slice("file:".length), place);
    const read = (await call("getElement", { token, params: { id, elementId: found.element.id }, expect: 200 })).body;
    assert.deepEqual([read.key, read.fileKey], [key, fileKey], place);
  }
});

test("an element that is not there is an answer, with its file where that is still there", async () => {
  const { token } = await newSession();
  const id = await revision();
  const { fileKey } = KEYS["core/src/main/kotlin/shop/core/Book.kt#Book"] ?? {};
  const locate = async (/** @type {{ key: string, fileKey?: string }} */ body) =>
    (await call("locateElement", { token, params: { id }, body, expect: 200 })).body;

  const gone = await locate({ key: "type:Magazine", fileKey });
  assert.equal(gone.element, undefined);
  assert.equal(gone.file.name, "Book.kt");
  // A declaration is nothing without its file, and no key finds it in another.
  assert.deepEqual(await locate({ key: "type:Book" }), {});
  assert.deepEqual(await locate({ key: "type:Book", fileKey: "file:core/src/main/kotlin/shop/core/Magazine.kt" }), {});
});

test("a key no element can have is a 400, and only a revision that is not there a 404", async () => {
  const { token } = await admin();
  const id = await revision();
  const key = "jvm.module:core";
  for (const bad of BAD_IDS) await call("locateElement", { token, params: { id: bad }, body: { key }, expect: 400 });
  // Empty, over the length of the column, with a NUL and with half a surrogate pair.
  for (const bad of ["", "k".repeat(701), "a\u0000b", "a\ud800b"]) {
    await call("locateElement", { token, params: { id }, body: { key: bad }, expect: 400 });
    await call("locateElement", { token, params: { id }, body: { key, fileKey: bad }, expect: 400 });
  }
  await call("locateElement", { token, params: { id }, body: {}, expect: 400 });
  await call("locateElement", { token, params: { id }, rawBody: "{", expect: 400 });
  await call("locateElement", { token, params: { id: NO_SUCH_ID }, body: { key }, expect: 404 });
  await call("locateElement", { params: { id }, body: { key }, expect: 401 });
});

test("a function tells how often it changed, and by which commits", async () => {
  const { token } = await newSession();
  const id = await revision();
  const query = { sort: "-hotspot", category: "CALLABLE", test: "false", external: "false" };
  const { body } = await call("listElements", { token, params: { id }, query, expect: 200 });
  const [first, second] = body.items;
  assert.equal(first.name, "discount");
  const { hotspot, ...counts } = first.measures.changes;
  assert.deepEqual(counts, { total: 1, recent: 1, fixes: 0, unknownKind: 1 });
  assert.ok(hotspot > 0, "the only one that has changed stands above the others");
  // It never changed since it was made, which is not the same as not known.
  assert.equal(second.measures.changes.total, 0);

  const listed = (await call("listElementCommits", { token, params: { id, elementId: first.id }, expect: 200 })).body;
  assert.equal(listed.total, 1);
  assert.equal(listed.items[0].summary, SUMMARY);
  assert.equal(listed.items[0].kind, "UNKNOWN");
  const none = (await call("listElementCommits", { token, params: { id, elementId: second.id }, expect: 200 })).body;
  assert.deepEqual([none.items, none.total], [[], 0]);
});

test("in a period an element counts the changes of the commits written in it", async () => {
  const { token } = await newSession();
  const id = await revision();
  const query = { q: "discount", category: "CALLABLE", test: "false", external: "false" };
  const [found] = (await call("listElements", { token, params: { id }, query, expect: 200 })).body.items;
  const params = { id, elementId: found.id };
  const fetch = async (/** @type {Record<string, string>} */ period) => (await call("getElement", { token, params, query: period, expect: 200 })).body;
  const whole = await fetch({});
  assert.equal(whole.period, undefined);
  assert.equal(whole.measures.changes.total, 1);

  // Both commits of `shared` are of 2024-01-01, the day of its indexed commit.
  const lately = await fetch({ last: "30d" });
  assert.deepEqual(lately.period, { since: "2023-12-03", until: "2024-01-01", last: "30d", commits: 2 });
  assert.deepEqual(lately.measures.changes, { total: 1, recent: 1, fixes: 0, unknownKind: 1 });
  const before = await fetch({ until: "2023-12-31" });
  assert.deepEqual(before.measures.changes, { total: 0, recent: 0, fixes: 0, unknownKind: 0 });
  assert.deepEqual(before.period, { until: "2023-12-31", commits: 0 });

  const listed = (await call("listElementCommits", { token, params, query: { last: "1w" }, expect: 200 })).body;
  assert.deepEqual([listed.total, listed.items[0].summary, listed.period.since], [1, SUMMARY, "2023-12-26"]);
  const none = (await call("listElementCommits", { token, params, query: { since: "2024-01-02" }, expect: 200 })).body;
  assert.deepEqual([none.items, none.total], [[], 0]);

  await call("getElement", { token, params, query: { since: "2024-02-30" }, expect: 400 });
  await call("listElementCommits", { token, params, query: { since: "2024-01-02", until: "2024-01-01" }, expect: 400 });
});

test("in a period the list of elements counts, sorts and ranks by the changes written in it", async () => {
  const { token } = await newSession();
  const id = await revision();
  const callables = { sort: "-hotspot", category: "CALLABLE", test: "false", external: "false" };
  const list = async (/** @type {Record<string, string>} */ period) =>
    (await call("listElements", { token, params: { id }, query: { ...callables, ...period }, expect: 200 })).body;
  const whole = await list({});
  assert.equal(whole.period, undefined);

  const lately = await list({ last: "30d" });
  assert.deepEqual(lately.period, { since: "2023-12-03", until: "2024-01-01", last: "30d", commits: 2 });
  assert.equal(lately.items[0].name, "discount");
  assert.deepEqual(lately.items[0].measures.changes, whole.items[0].measures.changes, "one change, which halving has not touched yet");

  const before = await list({ until: "2023-12-31" });
  assert.equal(before.total, whole.total);
  assert.ok(before.items.every((/** @type {any} */ one) => (one.measures?.changes?.total ?? 0) === 0 && (one.measures?.changes?.hotspot ?? 0) === 0));

  await call("listElements", { token, params: { id }, query: { last: "0d" }, expect: 400 });
});

test("the graph of a revision joins the file that extends to the file that declares", async () => {
  const { token } = await newSession();
  const id = await revision();
  const { body } = await call("getGraph", { token, params: { id }, query: { level: "FILE" }, expect: 200 });
  const node = (/** @type {string} */ name) => body.nodes.find((/** @type {{ name: string }} */ one) => one.name === name);
  const [from, to] = [node("Book.kt"), node("Item.kt")];
  assert.ok(from && to, "both files are nodes");
  assert.ok(body.edges.some((/** @type {{ sourceId: number, targetId: number }} */ edge) => edge.sourceId === from.id && edge.targetId === to.id));
});

test("elements and graphs that are not there are 404, a bad id or query 400, and no session 401", async () => {
  const { token } = await admin();
  const id = await revision();
  for (const bad of BAD_IDS) {
    await call("listElements", { token, params: { id: bad }, expect: 400 });
    await call("getElement", { token, params: { id, elementId: bad }, expect: 400 });
    await call("listElementCommits", { token, params: { id, elementId: bad }, expect: 400 });
    await call("getGraph", { token, params: { id: bad }, query: { level: "FILE" }, expect: 400 });
  }
  await call("listElements", { token, params: { id: NO_SUCH_ID }, expect: 404 });
  await call("getElement", { token, params: { id, elementId: NO_SUCH_ID }, expect: 404 });
  await call("listElementCommits", { token, params: { id, elementId: NO_SUCH_ID }, expect: 404 });
  await call("getGraph", { token, params: { id: NO_SUCH_ID }, query: { level: "FILE" }, expect: 404 });
  await call("listElements", { token, params: { id }, query: { sort: "size" }, expect: 400 });
  await call("getGraph", { token, params: { id }, query: { level: "DECLARATION" }, expect: 400 });
  await call("listElements", { params: { id }, expect: 401 });
  await call("getElement", { params: { id, elementId: 0 }, expect: 401 });
  await call("listElementCommits", { params: { id, elementId: 0 }, expect: 401 });
  await call("getGraph", { params: { id }, query: { level: "FILE" }, expect: 401 });
});
