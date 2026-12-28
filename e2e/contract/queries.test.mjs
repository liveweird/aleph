// checkQuery: 200, 400, 401. queryElements and queryGraph: 200, 400, 401, 404, 429. They ask the revision of
// the shared fixture (fixtures/shared); every answer below is counted by hand from fixtures/shared.expected.mjs.
import assert from "node:assert/strict";
import test from "node:test";
import { MODULE_EDGES } from "../fixtures/shared.expected.mjs";
import { admin, BAD_IDS, call, NO_SUCH_ID, newSession, sharedRepository } from "./support.mjs";

const INVALID = "urn:aleph:problem:query-invalid";
/** On a slow machine a query runs out of its time before it has read as many rows as are too many. */
const TOO_MUCH = ["urn:aleph:problem:query-too-broad", "urn:aleph:problem:query-too-slow"];
const SPENT = "urn:aleph:problem:query-budget-spent";

/** A test function, one of the product and one declared outside the repository. */
const THREE = "MATCH (c:callable) WHERE c.name IN ['main', 'checkoutTotals', 'println'] RETURN c";

/** Three walks from the module of everything: 70 elements to the third power, over the rows allowed. */
const TOO_MANY_ROWS =
  "MATCH (m:module {name: 'shop'})-[:contains*]->(a), (m)-[:contains*]->(b), (m)-[:contains*]->(c) RETURN a, b, c";

/** @returns {Promise<number>} The revision of the shared repository. */
const revision = async () => (await sharedRepository()).currentRevision.id;

/**
 * A query of exactly `units` UTF-16 code units that finds the class `Book`, filled up with a comment
 * of letters that take three bytes each.
 *
 * @param {number} units
 */
function filledTo(units) {
  const [head, tail] = ["MATCH (t:type {name: 'Book'}) /*", "*/ RETURN t"];
  return head + "漢".repeat(units - head.length - tail.length) + tail;
}

/**
 * @param {number} id
 * @param {string} token
 * @param {string} text
 * @param {Record<string, string | number>} [query] The parameters of the page.
 */
async function answer(id, token, text, query) {
  const { body } = await call("queryElements", { token, params: { id }, query, body: { query: text }, expect: 200 });
  return body;
}

/** @param {{ items: { name: string }[] }} page */
const names = (page) => page.items.map((item) => item.name);

/**
 * The picture of a query's result, with its nodes by name and its edges as `source > target CATEGORY
 * CERTAINTY count`, both sorted. The queries asked here find no two elements of one name.
 *
 * @param {number} id
 * @param {string} token
 * @param {string} text
 * @param {Record<string, string | number>} [query]
 */
async function picture(id, token, text, query) {
  const { body } = await call("queryGraph", { token, params: { id }, query, body: { query: text }, expect: 200 });
  /** @type {Map<number, string>} */
  const named = new Map(body.nodes.map((/** @type {any} */ node) => [node.id, node.name]));
  const edges = body.edges.flatMap((/** @type {any} */ edge) =>
    edge.counts.map((/** @type {any} */ { category, certainty, count }) =>
      `${named.get(edge.sourceId)} > ${named.get(edge.targetId)} ${category} ${certainty} ${count}`));
  return { body, nodes: [...named.values()].sort(), edges: edges.sort() };
}

test("a query is answered by the elements it finds, sorted and cut into pages", async () => {
  const { token } = await newSession();
  const id = await revision();

  const hard = await answer(id, token, "MATCH (f:callable) WHERE f.cognitive > 1 RETURN f", { sort: "-cognitive" });
  assert.deepEqual(names(hard), ["discount", "dispatch"]);
  assert.deepEqual([hard.page, hard.pageSize, hard.total, hard.leftOut], [1, 20, 2, { external: 0, test: 0 }]);
  assert.equal(hard.items[0].path, "app/src/main/kotlin/shop/app/Pricing.kt");

  const handlers = await answer(id, token, "MATCH (a:type)-[:implements]->(h:type {name: 'Handler'}) RETURN a, h", { sort: "name" });
  assert.deepEqual(names(handlers), ["FastHandler", "Handler", "SlowHandler"]);

  const second = await answer(id, token, THREE, { sort: "name", pageSize: 1, page: 2 });
  assert.deepEqual([names(second), second.total], [["main"], 3]);
  assert.deepEqual(names(await answer(id, token, THREE, { sort: "-name" })), ["println", "main", "checkoutTotals"]);

  // Of the three only `discount` has changed, so the history puts it before what has not.
  const changed = "MATCH (f:callable) WHERE f.name IN ['audit', 'discount', 'main'] RETURN f";
  assert.equal(names(await answer(id, token, changed, { sort: "-changes" }))[0], "discount");

  const none = await answer(id, token, "MATCH (t:type {name: 'NoSuchThing'}) RETURN t");
  assert.deepEqual([none.items, none.total], [[], 0]);
});

test("test code and what is declared outside are left out on request, and counted", async () => {
  const { token } = await newSession();
  const id = await revision();
  /** @param {Record<string, string>} query */
  const shown = async (query) => {
    const page = await answer(id, token, THREE, { sort: "name", ...query });
    return [names(page), page.total, page.leftOut.external, page.leftOut.test];
  };
  assert.deepEqual(await shown({}), [["checkoutTotals", "main", "println"], 3, 0, 0]);
  assert.deepEqual(await shown({ external: "false" }), [["checkoutTotals", "main"], 2, 1, 0]);
  assert.deepEqual(await shown({ test: "false" }), [["main", "println"], 2, 0, 1]);
  assert.deepEqual(await shown({ external: "false", test: "false" }), [["main"], 1, 1, 1]);
  assert.deepEqual(await shown({ external: "true" }), [["println"], 1, 2, 0]);
});

test("the picture of an answer has an edge from each node that holds the source to each that holds the target", async () => {
  const { token } = await newSession();
  const id = await revision();
  // `Order.total` calls `Item.price`, so the two classes and the two methods are joined each way down; `Order.item`
  // is an `Item`; what `total` reads of its own class is no edge, for the class holds both ends.
  const nested =
    "MATCH (t:type)-[:contains]->(f:callable) WHERE t.name IN ['Order', 'Item'] AND f.name IN ['total', 'price'] RETURN t, f";
  const { body, nodes, edges } = await picture(id, token, nested);
  assert.deepEqual(nodes, ["Item", "Order", "price", "total"]);
  assert.deepEqual(edges, [
    "Order > Item CALL EXACT 1",
    "Order > Item TYPE_USE EXACT 1",
    "Order > price CALL EXACT 1",
    "total > Item CALL EXACT 1",
    "total > price CALL EXACT 1",
  ]);
  assert.deepEqual(
    [body.totalNodes, body.truncated, body.edgesTruncated, body.edgesCounted, body.leftOut],
    [4, false, false, true, { external: 0, test: 0 }],
  );
  // Those of the whole revision, as the graph of its modules says them.
  const whole = (await call("getGraph", { token, params: { id }, query: { level: "MODULE" }, expect: 200 })).body;
  assert.deepEqual([body.references, body.unresolved], [whole.references, whole.unresolved]);
  assert.ok(body.unresolved > 0 && body.references > body.unresolved);
});

test("the picture of modules counts the places of MODULE_EDGES, and test code by its source", async () => {
  const { token } = await newSession();
  const id = await revision();
  const modules = "MATCH (m:module) WHERE m.name IN ['app', 'core'] RETURN m";
  const [[source, target, counts]] = MODULE_EDGES;
  assert.deepEqual([source, target], ["module:app", "module:core"]);
  const all = await picture(id, token, modules);
  assert.deepEqual(all.nodes, ["app", "core"]);
  assert.deepEqual(all.edges, Object.entries(counts).map(([category, count]) => `app > core ${category} EXACT ${count}`).sort());
  // The tests of `app` import one class of `core` and instantiate it twice.
  const product = await picture(id, token, modules, { test: "false" });
  assert.deepEqual(product.edges, ["app > core CALL EXACT 5", "app > core IMPORT EXACT 7", "app > core TYPE_USE EXACT 3"]);
  const imports = await picture(id, token, modules, { category: "IMPORT" });
  assert.deepEqual(imports.edges, ["app > core IMPORT EXACT 8"]);
});

test("the picture leaves out what the switches and the limit leave out, and says so", async () => {
  const { token } = await newSession();
  const id = await revision();
  /** @param {Record<string, string | number>} [query] */
  const shown = async (query) => {
    const { body, nodes, edges } = await picture(id, token, THREE, query);
    return [nodes, edges, body.totalNodes, body.truncated, body.leftOut.external, body.leftOut.test];
  };
  const toMain = "checkoutTotals > main CALL EXACT 1";
  const testPrints = "checkoutTotals > println CALL EXACT 1";
  const mainPrints = "main > println CALL EXACT 2";
  assert.deepEqual(await shown(), [["checkoutTotals", "main", "println"], [toMain, testPrints, mainPrints], 3, false, 0, 0]);
  assert.deepEqual(await shown({ external: "false" }), [["checkoutTotals", "main"], [toMain], 2, false, 1, 0]);
  assert.deepEqual(await shown({ test: "false" }), [["main", "println"], [mainPrints], 2, false, 0, 1]);
  // Only `main` has connections inside the repository that are not test code.
  assert.deepEqual(await shown({ limit: 1 }), [["main"], [], 3, true, 0, 0]);
});

test("a query is checked without a revision: what is wrong, what it asks for, what it reads", async () => {
  const { token } = await newSession();
  /** @param {string} query */
  const checked = async (query) => (await call("checkQuery", { token, body: { query }, expect: 200 })).body;

  assert.deepEqual(await checked("MATCH (f:callable) WHERE NOT EXISTS { (f)<-[:calls]-() } RETURN f"), {
    diagnostics: [],
    absence: true,
    measures: [],
  });
  const measured = await checked("MATCH (f:callable) WHERE f.cognitive > 15 AND f.changes > 10 RETURN f");
  assert.deepEqual([measured.diagnostics, measured.absence, measured.measures], [[], false, ["COMPLEXITY", "CHANGES"]]);

  const unknown = await checked("MATCH (a:typ) RETURN a");
  const [{ message, ...finding }] = unknown.diagnostics;
  assert.ok(message.length > 0);
  assert.deepEqual(finding, {
    code: "UNKNOWN_LABEL",
    subject: "typ",
    suggestion: "type",
    line: 1,
    column: 10,
    endLine: 1,
    endColumn: 13,
  });
  const writing = await checked("CREATE (a) RETURN a");
  assert.deepEqual([writing.diagnostics[0].code, writing.diagnostics[0].feature], ["UNSUPPORTED", "WRITE"]);
});

test("a query of 2,000 units of letters outside ASCII is answered, and one unit more is refused", async () => {
  const { token } = await newSession();
  const id = await revision();
  assert.equal(filledTo(2000).length, 2000);
  assert.deepEqual(names(await answer(id, token, filledTo(2000))), ["Book"]);
  const checked = await call("checkQuery", { token, body: { query: filledTo(2000) }, expect: 200 });
  assert.deepEqual(checked.body.diagnostics, []);

  const long = await call("queryElements", { token, params: { id }, body: { query: filledTo(2001) }, expect: 400 });
  assert.equal(long.body.type, INVALID);
});

test("a body of 1 MiB of nested arrays or objects is answered, and the server goes on", async () => {
  const { token } = await newSession();
  const id = await revision();
  const most = 1024 * 1024;
  /**
   * `open` and `close` as often as they fit around `middle`, then spaces up to the largest body.
   *
   * @param {string} head
   * @param {string} open
   * @param {string} middle
   * @param {string} close
   * @param {string} tail
   */
  const nested = (head, open, middle, close, tail) => {
    const times = Math.floor((most - head.length - middle.length - tail.length) / (open.length + close.length));
    return (head + open.repeat(times) + middle + close.repeat(times) + tail).padEnd(most, " ");
  };
  const bodies = [
    nested("", "[", "", "", ""),
    nested("", '{"a":', "", "", ""),
    nested('{"query":', "[", "", "]", "}"),
    nested('{"query":', '{"a":', "1", "}", "}"),
    // Under a name the body does not have, so that it is passed over rather than read.
    nested('{"more":', "[", "", "]", ',"query":"x"}'),
    nested('{"more":', '{"a":', "1", "}", ',"query":"x"}'),
  ];
  for (const rawBody of bodies) {
    assert.equal(rawBody.length, most);
    const answers = [await call("checkQuery", { token, rawBody }), await call("queryElements", { token, params: { id }, rawBody })];
    for (const { status } of answers) assert.ok(status === 400 || status === 200, `${status} for ${rawBody.slice(0, 20)}`);
  }
  assert.deepEqual(names(await answer(id, token, THREE, { sort: "name" })), ["checkoutTotals", "main", "println"]);
});

test("queries that cannot be answered are refused by their type, and nothing of them is repeated", async () => {
  const { token } = await newSession();
  const id = await revision();

  const wrong = await call("queryElements", { token, params: { id }, body: { query: "MATCH (a:Zebra) RETURN a" }, expect: 400 });
  assert.equal(wrong.body.type, INVALID);
  assert.match(wrong.body.detail, /line 1, column 10/);
  assert.doesNotMatch(JSON.stringify(wrong.body), /zebra/i);

  for (const operationId of ["queryElements", "queryGraph"]) {
    const broad = await call(operationId, { token, params: { id }, body: { query: TOO_MANY_ROWS }, expect: 400 });
    assert.ok(TOO_MUCH.includes(broad.body.type), `${operationId}: ${broad.body.type}`);
  }
  const unknown = await call("queryGraph", { token, params: { id }, body: { query: "MATCH (a:Zebra) RETURN a" }, expect: 400 });
  assert.equal(unknown.body.type, INVALID);
  assert.doesNotMatch(JSON.stringify(unknown.body), /zebra/i);
});

test("a body, an id or a parameter that is none is 400, a revision that is not there 404, no session 401", async () => {
  const { token } = await admin();
  const id = await revision();
  const body = { query: THREE };
  for (const rawBody of ["{", "[]", '{"query": 1}', "{}"]) {
    const check = await call("checkQuery", { token, rawBody, expect: 400 });
    const run = await call("queryElements", { token, params: { id }, rawBody, expect: 400 });
    const drawn = await call("queryGraph", { token, params: { id }, rawBody, expect: 400 });
    for (const refused of [check, run, drawn]) assert.ok((refused.body.type ?? "about:blank") === "about:blank", rawBody);
  }
  for (const bad of BAD_IDS) {
    for (const operationId of ["queryElements", "queryGraph"]) await call(operationId, { token, params: { id: bad }, body, expect: 400 });
  }
  /** @type {Record<string, string | number>[]} */
  const badParameters = [{ sort: "size" }, { page: 0 }, { pageSize: 101 }, { test: "yes" }];
  for (const query of badParameters) {
    await call("queryElements", { token, params: { id }, query, body, expect: 400 });
  }
  /** @type {Record<string, string | number>[]} */
  const badChoices = [{ limit: 0 }, { limit: 501 }, { certainty: "SURE" }, { category: "CALLS" }, { kind: "no.kind" }, { test: "yes" }];
  for (const query of badChoices) await call("queryGraph", { token, params: { id }, query, body, expect: 400 });
  await call("queryElements", { token, params: { id: NO_SUCH_ID }, body, expect: 404 });
  await call("queryGraph", { token, params: { id: NO_SUCH_ID }, body, expect: 404 });
  await call("checkQuery", { body, expect: 401 });
  await call("queryElements", { params: { id }, body, expect: 401 });
  await call("queryGraph", { params: { id }, body, expect: 401 });
});

test("a user who keeps asking for long work is told to wait, and nobody else is", async () => {
  const calm = await newSession();
  const id = await revision();
  // The two operations that run a query take their time from one budget of the user. Each of them uses up
  // the budget of a user of its own, so that it is that operation which is charged.
  for (const operationId of ["queryElements", "queryGraph"]) {
    const busy = await newSession();
    const ask = () => call(operationId, { token: busy.token, params: { id }, body: { query: TOO_MANY_ROWS } });
    /** @type {Awaited<ReturnType<typeof ask>> | undefined} */
    let told;
    // Each takes a measurable part of the 10 seconds a user has; 250 ms of each second comes back.
    for (let asked = 0; asked < 400 && told === undefined; asked += 1) {
      const got = await ask();
      if (got.status === 429) told = got;
      else assert.equal(got.status, 400);
    }
    assert.ok(told, `the time of one user is bounded: ${operationId}`);
    assert.equal(told.body.type, SPENT);
    assert.match(told.headers.get("retry-after") ?? "", /^[1-9]\d*$/);
    // Checking a query costs no query time.
    await call("checkQuery", { token: busy.token, body: { query: THREE }, expect: 200 });
  }
  assert.deepEqual(names(await answer(id, calm.token, THREE, { sort: "name" })), ["checkoutTotals", "main", "println"]);
});
