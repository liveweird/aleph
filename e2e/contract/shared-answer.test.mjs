// What the API says of the code base in fixtures/shared, held against the answer counted by hand
// (fixtures/shared.expected.mjs). A test is skipped while an operation it reads is not served.
import assert from "node:assert/strict";
import test from "node:test";
import {
  BROKEN_FILE, DEPENDENCIES, ELEMENTS, HUGE_FILE, INDEXED, MODULE_EDGES, PACKAGE_EDGES, SKIPPED, TEST_ELEMENTS,
  UNRESOLVED, UNSURE,
} from "../fixtures/shared.expected.mjs";
import { loadPending } from "./conformance.mjs";
import { admin, call, sharedRepository } from "./support.mjs";

const pending = loadPending();

/**
 * Why a test is not run yet, or `false`. Every test names elements, so each reads `listElements`.
 *
 * @param {...string} operations
 */
const unserved = (...operations) =>
  ["listElements", ...operations].some((operation) => pending.includes(operation)) && "what it reads is not served yet";

const PLACES = ["listElementDependencies", "listDependencySites"];

/** The elements something can be written in, so that it can depend on something. */
const SOURCES = ["FILE", "TYPE", "EXTENSION", "CALLABLE", "VALUE"];

/**
 * Every row of a list, page after page, with what the first page says beside its rows.
 *
 * @param {string} operationId
 * @param {string} token
 * @param {Record<string, number>} params
 * @param {Record<string, string | number>} [query]
 * @returns {Promise<{ items: any[], total: number, level: string }>}
 */
async function everyRow(operationId, token, params, query = {}) {
  const items = [];
  for (let page = 1; ; page += 1) {
    const { body } = await call(operationId, { token, params, query: { ...query, page, pageSize: 100 }, expect: 200 });
    items.push(...body.items);
    if (page * 100 >= body.total) return { ...body, items };
  }
}

/**
 * The elements of the shared revision, and `key` that names one as the expected answer does.
 */
async function readElements() {
  const { token } = await admin();
  const id = (await sharedRepository()).currentRevision.id;
  const own = (await everyRow("listElements", token, { id }, { external: "false" })).items;
  const others = (await everyRow("listElements", token, { id }, { external: "true" })).items;
  const byId = new Map([...own, ...others].map((element) => [element.id, element]));
  /**
   * @param {number} elementId
   * @returns {string}
   */
  function key(elementId) {
    const element = byId.get(elementId);
    assert.ok(element, `element ${elementId} is named and not listed`);
    if (element.external) return `external:${element.qualifiedName}`;
    if (element.kind === "jvm.gradle_module") return `module:${element.name}`;
    const above = element.parentId === undefined ? "" : key(element.parentId);
    if (element.category === "MODULE") return `set:${above.replace("module:", "")}/${element.name}`;
    if (element.category === "NAMESPACE") return `package:${above.replace("set:", "")}/${element.name}`;
    if (element.category === "FILE") return element.path;
    return above.includes("#") ? `${above}.${element.name}` : `${above}#${element.name}`;
  }
  return { token, id, own, key };
}

/** @type {ReturnType<typeof readElements> | undefined} */
let elements;
const theElements = () => (elements ??= readElements());

/** Every place behind every dependency, each once, asked for from every element that could state one. */
async function readPlaces() {
  const { token, id, own, key } = await theElements();
  const places = new Map();
  for (const element of own.filter((one) => SOURCES.includes(one.category))) {
    const rows = await everyRow("listElementDependencies", token, { id, elementId: element.id }, { direction: "OUTGOING" });
    for (const row of rows.items) {
      const query = { level: rows.level, sourceId: element.id, targetId: row.element.id };
      for (const site of (await everyRow("listDependencySites", token, { id }, query)).items) {
        const place = {
          source: key(site.source.id),
          kind: site.kind.replace("kotlin.", ""),
          target: key(site.target.id),
          certainty: site.certainty,
          path: site.path,
          line: site.line,
        };
        places.set(JSON.stringify(place), place);
      }
    }
  }
  return [...places.values()];
}

/** @type {ReturnType<typeof readPlaces> | undefined} */
let places;
const thePlaces = () => (places ??= readPlaces());

/**
 * The entry of `UNSURE` for something written at this line, if there is one.
 *
 * @param {string} path
 * @param {number} line
 * @param {string} kind
 */
const unsureAt = (path, line, kind) =>
  UNSURE.find((one) => one.path === path && one.lines.includes(line) && one.kinds.includes(kind.replace("kotlin.", "")));

test("each file is read, read in part, or says why it was not", { skip: unserved() }, async () => {
  const { token, id } = await theElements();
  const files = (await everyRow("listRevisionFiles", token, { id })).items;
  assert.deepEqual(
    Object.fromEntries(
      files.map((/** @type {{ path: string, status: string, skipReason?: string }} */ file) => [
        file.path,
        file.skipReason ?? file.status,
      ]),
    ),
    { ...Object.fromEntries(INDEXED.map((path) => [path, "INDEXED"])), [BROKEN_FILE]: "SYNTAX_ERRORS", ...SKIPPED },
  );
});

test("the elements are those the code declares, and test code is told apart", { skip: unserved() }, async () => {
  const { own, key } = await theElements();
  // What a file that was not read whole declares, and the package of one never read, are not known.
  const known = own.filter((element) => ![BROKEN_FILE, HUGE_FILE].includes(element.path) && element.name !== "(not read)");
  assert.equal(known.length, Object.keys(ELEMENTS).length);
  assert.deepEqual(Object.fromEntries(known.map((element) => [key(element.id), element.kind])), ELEMENTS);
  const inTests = known.filter((element) => element.test).map((element) => key(element.id));
  assert.deepEqual(inTests.sort(), [...TEST_ELEMENTS].sort());
});

test("every dependency the code leaves no doubt about is found, exact, and no other", { skip: unserved(...PLACES) }, async () => {
  const sure = (await thePlaces()).filter((one) => !unsureAt(one.path, one.line, one.kind) && one.path !== BROKEN_FILE);
  assert.deepEqual(
    sure.map((one) => `${one.source} ${one.kind} ${one.target} ${one.line} ${one.certainty}`).sort(),
    DEPENDENCIES.map((row) => `${row.join(" ")} EXACT`).sort(),
  );
});

for (const unsure of UNSURE) {
  test(`is not sure of a wrong target: ${unsure.about}`, { skip: unserved(...PLACES) }, async () => {
    const claimed = (await thePlaces()).filter(
      (one) =>
        unsureAt(one.path, one.line, one.kind) === unsure &&
        !unsure.right.includes(one.target) &&
        one.certainty !== "CANDIDATE",
    );
    assert.deepEqual(claimed, []);
  });
}

test("a name that nothing declares stays unresolved, with the reason", { skip: unserved("listUnresolvedReferences") }, async () => {
  const { token, id, key } = await theElements();
  const rows = (await everyRow("listUnresolvedReferences", token, { id })).items;
  const sure = rows.filter((/** @type {any} */ row) => !unsureAt(row.path, row.line, row.kind) && row.path !== BROKEN_FILE);
  assert.deepEqual(
    sure.map((/** @type {any} */ { source, name, kind, reason, count, path, line }) => (
      { source: key(source.id), name, kind, reason, count, path, line }
    )),
    UNRESOLVED,
  );
});

for (const [level, expected] of /** @type {const} */ ([["NAMESPACE", PACKAGE_EDGES], ["MODULE", MODULE_EDGES]])) {
  test(`the ${level} graph joins what depends on what, with the places counted`, { skip: unserved("getGraph") }, async () => {
    const { token, id, key } = await theElements();
    const { body } = await call("getGraph", { token, params: { id }, query: { level, external: "false" }, expect: 200 });
    assert.equal(body.truncated || body.edgesTruncated, false);
    const edges = body.edges.flatMap((/** @type {any} */ edge) =>
      edge.counts.map((/** @type {any} */ { category, certainty, count }) =>
        `${key(edge.sourceId)} ${key(edge.targetId)} ${category} ${certainty} ${count}`),
    );
    assert.deepEqual(
      edges.sort(),
      expected
        .flatMap(([source, target, counts]) =>
          Object.entries(counts).map(([category, count]) => `${source} ${target} ${category} EXACT ${count}`))
        .sort(),
    );
  });
}
