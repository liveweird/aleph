// getEndpoints and getEndpointWays: 200, 400, 401, 404. They read the repository `endpoints` of fixtures/repos.sh, and
// the answers are held against what is counted by hand from its files (fixtures/endpoints.expected.mjs).
import assert from "node:assert/strict";
import test from "node:test";
import { ENDPOINTS, HEALTH_STEPS, LATEST_STEPS, LEADS, TABLE_NAMES } from "../fixtures/endpoints.expected.mjs";
import { BAD_IDS, call, endpointsRepository, NO_SUCH_ID, newSession } from "./support.mjs";

/** @returns {Promise<number>} The revision of `endpoints`. */
const revision = async () => (await endpointsRepository()).currentRevision.id;

/** @param {any[][]} rows */
const sorted = (rows) => rows.map((row) => JSON.stringify(row)).sort();

/** @param {any} one */
const named = (one) => `${one.method} ${one.path} ${one.handlerName}`;

test("the endpoints of a revision come with the tables they lead to, to everybody signed in", async () => {
  const { token } = await newSession();
  const id = await revision();
  /** @param {Record<string, string | number>} query */
  const read = async (query) => (await call("getEndpoints", { token, params: { id }, query, expect: 200 })).body;

  const all = await read({});
  assert.deepEqual([all.waysKnown, all.totalEndpoints, all.truncated], [true, ENDPOINTS.length, false]);
  assert.deepEqual(
    sorted(
      all.endpoints.map((/** @type {any} */ one) => [
        one.method,
        one.path,
        one.handlerName,
        one.holderName ?? null,
        one.filePath,
        one.line,
        one.lineEnd ?? null,
        one.reached,
        one.passed,
      ]),
    ),
    sorted(ENDPOINTS),
  );
  assert.ok(all.endpoints.every((/** @type {any} */ one) => one.followed && !one.cut && !one.test));
  assert.ok(all.endpoints.every((/** @type {any} */ one) => all.modules.some((/** @type {any} */ module) => module.id === one.moduleId)));
  assert.deepEqual(all.tables.map((/** @type {any} */ table) => table.name).sort(), TABLE_NAMES);

  const endpoint = new Map(all.endpoints.map((/** @type {any} */ one) => [one.id, named(one)]));
  const table = new Map(all.tables.map((/** @type {any} */ one) => [one.id, one.name]));
  assert.deepEqual(
    sorted(all.leads.map((/** @type {any} */ lead) => [endpoint.get(lead.endpointId), table.get(lead.tableId), lead.access, lead.possible, lead.distance, lead.users])),
    sorted(LEADS),
  );

  assert.equal((await read({ test: "false" })).totalEndpoints, ENDPOINTS.length);
  assert.deepEqual((await read({ test: "true" })).endpoints, [], "no endpoint is declared in a test");
  const first = await read({ limit: 1 });
  assert.deepEqual([first.totalEndpoints, first.endpoints.length, first.truncated], [ENDPOINTS.length, 1, true]);
  assert.ok(first.leads.every((/** @type {any} */ lead) => lead.endpointId === first.endpoints[0].id));
});

test("the ways of an endpoint are a tree of steps to each table", async () => {
  const { token } = await newSession();
  const id = await revision();
  const all = (await call("getEndpoints", { token, params: { id }, expect: 200 })).body;
  /** @param {string} path @param {string} handler */
  const ways = async (path, handler) => {
    const found = all.endpoints.find((/** @type {any} */ one) => one.path === path && one.handlerName === handler);
    return (await call("getEndpointWays", { token, params: { id, elementId: found.id }, expect: 200 })).body;
  };

  const latest = await ways("/orders/latest", "users");
  assert.deepEqual([latest.waysKnown, latest.followed, latest.reached, latest.passed, latest.cut], [true, true, 4, 3, false]);
  assert.deepEqual(
    latest.steps.map((/** @type {any} */ step) => [step.name, step.holderName ?? null, step.how, step.possible]),
    LATEST_STEPS,
  );
  assert.deepEqual(
    latest.steps.map((/** @type {any} */ step) => step.parentStep ?? null),
    [null, 0, 1, 1],
  );
  assert.deepEqual(
    latest.ends.map((/** @type {any} */ end) => [end.tableName, end.access, end.possible, end.distance, end.users]).sort(),
    [
      ["archive", "READS", true, 2, 1],
      ["orders", "READS", true, 2, 1],
    ],
  );
  for (const end of latest.ends) assert.equal(latest.steps[end.step].how, "BELOW");

  const health = await ways("/health", "status");
  assert.deepEqual(health.ends, []);
  assert.deepEqual(
    health.steps.map((/** @type {any} */ step) => [step.name, step.holderName ?? null, step.how]),
    HEALTH_STEPS,
  );

  // The handler of an endpoint is no endpoint itself.
  const handler = (await call("getEndpointWays", { token, params: { id, elementId: all.endpoints[0].handlerId }, expect: 200 })).body;
  assert.deepEqual([handler.followed, handler.steps, handler.ends], [false, [], []]);
});

test("the endpoints refuse what they cannot read, and nobody unknown reads them", async () => {
  const { token } = await newSession();
  const id = await revision();
  /** @type {Record<string, string | number>[]} */
  const queries = [{ test: "yes" }, { limit: 0 }, { limit: 5001 }, { limit: "x" }];
  for (const query of queries) {
    await call("getEndpoints", { token, params: { id }, query, expect: 400 });
  }
  for (const bad of BAD_IDS) {
    await call("getEndpoints", { token, params: { id: bad }, expect: 400 });
    await call("getEndpointWays", { token, params: { id: bad, elementId: 0 }, expect: 400 });
    await call("getEndpointWays", { token, params: { id, elementId: bad }, expect: 400 });
  }
  await call("getEndpoints", { token, params: { id: NO_SUCH_ID }, expect: 404 });
  await call("getEndpointWays", { token, params: { id: NO_SUCH_ID, elementId: 0 }, expect: 404 });
  await call("getEndpointWays", { token, params: { id, elementId: NO_SUCH_ID }, expect: 404 });
  await call("getEndpoints", { params: { id }, expect: 401 });
  await call("getEndpointWays", { params: { id, elementId: 0 }, expect: 401 });
});
