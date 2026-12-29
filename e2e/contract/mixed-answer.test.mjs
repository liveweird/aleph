// What the API says of a repository with a Kotlin server and a web app in TypeScript, JSX and JavaScript
// (fixtures/mixed). The numbers are counted by hand from its files.
import assert from "node:assert/strict";
import test from "node:test";
import { admin, call, mixedRepository } from "./support.mjs";

async function theRevision() {
  const [{ token }, repository] = await Promise.all([admin(), mixedRepository()]);
  return { token, params: { id: repository.currentRevision.id } };
}

/** @param {string} level */
async function edgesAt(level) {
  const { token, params } = await theRevision();
  const { body } = await call("getGraph", { token, params, query: { level, external: "false", tests: "true" }, expect: 200 });
  const names = new Map(body.nodes.map((/** @type {any} */ node) => [node.id, node.qualifiedName]));
  return body.edges
    .map((/** @type {any} */ edge) => {
      const counts = edge.counts.map((/** @type {any} */ c) => `${c.category} ${c.certainty} ${c.count}`).sort();
      return `${names.get(edge.sourceId)} > ${names.get(edge.targetId)}: ${counts.join(", ")}`;
    })
    .sort();
}

test("both languages of a repository are read", async () => {
  const { token, params } = await theRevision();
  const { body } = await call("listRevisionFiles", { token, params, query: { pageSize: 100 }, expect: 200 });
  const read = body.items.map((/** @type {any} */ file) => `${file.path} ${file.plugin} ${file.status}`).sort();
  assert.deepEqual(read, [
    "src/main/kotlin/mixed/Orders.kt kotlin INDEXED",
    "web/scripts/warm.mjs typescript INDEXED",
    "web/src/api/index.ts typescript INDEXED",
    "web/src/api/orders.ts typescript INDEXED",
    "web/src/pages/Orders.test.tsx typescript INDEXED",
    "web/src/pages/Orders.tsx typescript INDEXED",
  ]);
});

test("the server and the web app are modules, and nothing joins them", async () => {
  const { token, params } = await theRevision();
  const { body } = await call("getGraph", { token, params, query: { level: "MODULE", external: "false" }, expect: 200 });
  assert.deepEqual(body.nodes.map((/** @type {any} */ n) => `${n.kind} ${n.name}`).sort(), ["ecma.npm_package web", "jvm.gradle_module mixed"]);
  assert.deepEqual(body.edges, []);
});

test("a dependency through a file that only hands on ends at the declaration", async () => {
  assert.deepEqual(await edgesAt("FILE"), [
    // `import("../src/api/orders.js")`, which is written in TypeScript.
    "web/scripts/warm.mjs > web/src/api/orders.ts: IMPORT EXACT 1",
    "web/src/api/index.ts > web/src/api/orders.ts: IMPORT EXACT 2",
    // The component is rendered.
    "web/src/pages/Orders.test.tsx > web/src/pages/Orders.tsx: CALL EXACT 1, IMPORT EXACT 1",
    // Both names come through `api/index.ts`. The type is written twice, the function called once, and a property
    // of the type is read.
    "web/src/pages/Orders.tsx > web/src/api/orders.ts: ACCESS EXACT 1, CALL EXACT 1, IMPORT EXACT 2, TYPE_USE EXACT 2",
  ]);
});
