// The contract helper against a small server that answers as each case says: what it lets through,
// and what it must catch.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import test, { after, before } from "node:test";
import {
  ContractViolation,
  createContract,
  declaredPairs,
  loadPending,
  missingPairs,
  pendingExercised,
} from "../contract/conformance.mjs";

const problem = {
  description: "problem",
  content: { "application/problem+json": { schema: { $ref: "#/components/schemas/Problem" } } },
};

const spec = {
  openapi: "3.0.3",
  paths: {
    "/things/{id}": {
      get: {
        operationId: "getThing",
        responses: {
          200: {
            description: "a thing",
            content: { "application/json": { schema: { $ref: "#/components/schemas/Thing" } } },
          },
          201: {
            description: "with a header",
            headers: { Location: { required: true, schema: { type: "string" } } },
          },
          204: { description: "nothing" },
          404: { $ref: "#/components/responses/NotFound" },
          500: problem,
        },
      },
    },
  },
  components: {
    responses: { NotFound: problem },
    schemas: {
      Thing: {
        type: "object",
        required: ["id", "name"],
        additionalProperties: false,
        properties: {
          id: { type: "integer", format: "int32" },
          name: { type: "string" },
          note: { type: "string", nullable: true },
          kind: { allOf: [{ $ref: "#/components/schemas/Kind" }], nullable: true },
        },
      },
      Kind: { type: "string", enum: ["a", "b"] },
      Problem: { type: "object", required: ["title"], properties: { title: { type: "string" } } },
    },
  },
};

const thing = { id: 1, name: "one" };
/** @param {unknown} body */
const json = (body, status = 200, type = "application/json; charset=utf-8") => ({
  status,
  headers: { "Content-Type": type },
  body: JSON.stringify(body),
});

/** @type {Record<string, { status: number, headers?: Record<string, string>, body?: string }>} */
const answers = {
  good: json(thing),
  nulls: json({ ...thing, note: null, kind: null }),
  missing: json({ title: "Not found" }, 404, "application/problem+json"),
  created: { status: 201, headers: { Location: "/things/2" } },
  empty: { status: 204 },
  undeclared: json(thing, 202),
  contentType: json(thing, 200, "text/plain"),
  missingField: json({ id: 1 }),
  wrongType: json({ id: "1", name: "one" }),
  outOfRange: json({ id: 2_147_483_648, name: "one" }),
  notNullable: json({ ...thing, name: null }),
  wrongEnum: json({ ...thing, kind: "c" }),
  extraField: json({ ...thing, secret: "s" }),
  notJson: { status: 200, headers: { "Content-Type": "application/json" }, body: "{" },
  noHeader: { status: 201 },
  unexpectedBody: { status: 201, headers: { Location: "/things/2" }, body: "hello" },
};

const server = createServer((request, response) => {
  const name = (request.url ?? "").split("/").at(-1) ?? "";
  const answer = answers[name];
  response.writeHead(answer?.status ?? 599, answer?.headers ?? {});
  response.end(answer?.body);
});

/** @type {string[]} */
const recorded = [];
/** @type {ReturnType<typeof createContract>["call"]} */
let call;

before(async () => {
  await new Promise((listening) => server.listen(0, "127.0.0.1", () => listening(undefined)));
  const address = server.address();
  assert.ok(address && typeof address === "object");
  ({ call } = createContract({
    spec,
    baseUrl: `http://127.0.0.1:${address.port}`,
    record: (operationId, status) => recorded.push(`${operationId} ${status}`),
  }));
});

after(() => server.close());

/** @param {string} id */
const get = (id, options = {}) => call("getThing", { params: { id }, ...options });

test("an answer that keeps the contract is returned and recorded", async () => {
  recorded.length = 0;
  assert.deepEqual((await get("good")).body, thing);
  await get("nulls");
  await get("missing", { expect: 404 });
  await get("created");
  await get("empty");
  assert.deepEqual(recorded, ["getThing 200", "getThing 200", "getThing 404", "getThing 201", "getThing 204"]);
});

const violations = [
  ["an undeclared status", "undeclared", /status 202 is not declared for getThing/],
  ["a wrong content type", "contentType", /content type "text\/plain" is not declared/],
  ["a missing required field", "missingField", /must have required property 'name'/],
  ["a wrong type", "wrongType", /body\/id must be integer/],
  ["a number out of its format's range", "outOfRange", /body\/id must pass "int32"|body\/id must match format "int32"/],
  ["null where it is not allowed", "notNullable", /body\/name must be string/],
  ["a value outside an enum", "wrongEnum", /body\/kind/],
  ["a property a closed schema does not have", "extraField", /additional properties: secret/],
  ["a body that is not JSON", "notJson", /not valid JSON/],
  ["a missing required header", "noHeader", /required header Location is missing/],
  ["a body where none is declared", "unexpectedBody", /declares no body/],
];

for (const [what, id, message] of /** @type {[string, string, RegExp][]} */ (violations)) {
  test(`${what} is caught and not recorded`, async () => {
    recorded.length = 0;
    await assert.rejects(get(id), (error) => {
      assert.ok(error instanceof ContractViolation);
      assert.match(error.message, message);
      return true;
    });
    assert.deepEqual(recorded, []);
  });
}

test("a conforming answer with another status than expected is caught", async () => {
  recorded.length = 0;
  await assert.rejects(get("missing", { expect: 200 }), /answered 404:\n {2}- expected status 200/);
  assert.deepEqual(recorded, []);
});

test("the pairs nobody exercised are named, 500 apart", () => {
  assert.deepEqual(declaredPairs(spec), ["getThing 200", "getThing 201", "getThing 204", "getThing 404"]);
  assert.deepEqual(missingPairs(spec, ["getThing 200", "getThing 204", ""]), ["getThing 201", "getThing 404"]);
});

test("a pending operation is not missed, and every other one still is", () => {
  assert.deepEqual(declaredPairs(spec, ["getThing"]), []);
  assert.deepEqual(missingPairs(spec, [], ["getThing"]), []);
  assert.deepEqual(declaredPairs(spec, ["another"]), declaredPairs(spec));
  assert.deepEqual(missingPairs(spec, ["getThing 200"], ["another"]), missingPairs(spec, ["getThing 200"]));
});

test("a pending operation that was exercised is named", () => {
  const exercised = ["getThing 404", "getThing 404", "other 200", ""];
  assert.deepEqual(pendingExercised(exercised, ["getThing"]), ["getThing 404"]);
  assert.deepEqual(pendingExercised(exercised, []), []);
});

test("no pending list means nothing is pending", () => {
  assert.deepEqual(loadPending(new URL("no-such-list.json", import.meta.url)), []);
});
