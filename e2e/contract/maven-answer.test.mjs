// What the API says of a Maven build with Java and Kotlin in one package (fixtures/maven). The numbers are counted by
// hand from its files. Java is read for what it declares only, and nothing may read as "none" because of that.
import assert from "node:assert/strict";
import test from "node:test";
import { admin, call, mavenRepository } from "./support.mjs";

async function theRevision() {
  const [{ token }, repository] = await Promise.all([admin(), mavenRepository()]);
  return { token, params: { id: repository.currentRevision.id } };
}

/** @param {string} qualifiedName @param {string} category */
async function theElement(qualifiedName, category) {
  const { token, params } = await theRevision();
  const { body } = await call("listElements", { token, params, query: { category, pageSize: 100 }, expect: 200 });
  const found = body.items.filter((/** @type {any} */ element) => element.qualifiedName === qualifiedName);
  assert.equal(found.length, 1, `one ${qualifiedName}`);
  const answer = await call("getElement", { token, params: { ...params, elementId: found[0].id }, expect: 200 });
  return { listed: found[0], element: answer.body };
}

test("Java and Kotlin files are read, and only Kotlin's references", async () => {
  const { token, params } = await theRevision();
  const { body } = await call("listRevisionFiles", { token, params, query: { pageSize: 100 }, expect: 200 });
  const read = body.items.map((/** @type {any} */ file) => `${file.path} ${file.plugin} ${file.status} ${file.referencesRead}`).sort();
  assert.deepEqual(read, [
    "api/src/main/java/depot/api/StockApi.java java INDEXED false",
    "core/src/main/java/depot/core/Item.java java INDEXED false",
    "core/src/main/java/depot/core/Stock.java java INDEXED false",
    "core/src/main/kotlin/depot/core/Labels.kt kotlin INDEXED true",
    "core/src/test/java/depot/core/StockTest.java java INDEXED false",
    "tools/src/main/java/depot/tools/Counter.java java INDEXED false",
  ]);
  const revision = await call("getRevision", { token, params, expect: 200 });
  assert.equal(revision.body.files.indexed, 6);
  assert.equal(revision.body.files.withoutReferences, 5);
});

test("the modules are those of the poms, named by their own artifact", async () => {
  const { token, params } = await theRevision();
  const { body } = await call("listElements", { token, params, query: { category: "MODULE", pageSize: 100 }, expect: 200 });
  const modules = body.items.map((/** @type {any} */ element) => `${element.kind} ${element.name}`).sort();
  assert.deepEqual(
    modules.filter((/** @type {string} */ one) => one.startsWith("jvm.maven_module")),
    // The name of the last needs a property, so its folder stands in for it.
    ["jvm.maven_module depot", "jvm.maven_module depot-api", "jvm.maven_module depot-core", "jvm.maven_module tools"],
  );
});

test("a package holds what both languages declare in it", async () => {
  const { token, params } = await theRevision();
  const { body } = await call("listElements", { token, params, query: { category: "TYPE", pageSize: 100 }, expect: 200 });
  const types = body.items
    .filter((/** @type {any} */ element) => !element.external && element.qualifiedName.startsWith("depot.core."))
    .map((/** @type {any} */ element) => `${element.kind} ${element.name}`)
    .sort();
  assert.deepEqual(types, ["java.class Stock", "java.class StockTest", "java.record Item", "kotlin.class Label"]);
});

test("a module or package was read for its references when a file inside it was", async () => {
  const { token, params } = await theRevision();
  const { body } = await call("listElements", { token, params, query: { external: "false", pageSize: 100 }, expect: 200 });
  assert.equal(body.total, body.items.length);
  const holders = body.items.filter((/** @type {any} */ element) => element.category === "MODULE" || element.category === "NAMESPACE");
  const said = holders.map((/** @type {any} */ element) => `${element.kind} ${element.qualifiedName} ${element.referencesRead}`).sort();
  const of = (/** @type {string} */ end) => said.filter((/** @type {string} */ one) => one.endsWith(end)).map((/** @type {string} */ one) => one.split(" ")[0]);
  // Core has a Kotlin file in its main source set. A source set has no fan numbers and says it all the same.
  assert.deepEqual(of(" true"), ["jvm.maven_module", "jvm.maven_module", "jvm.package", "jvm.source_set"], said.join("\n"));
  assert.deepEqual(of(" undefined"), []);
});

test("a Java type has a complexity, and what it uses and what uses it are not known", async () => {
  const { listed, element } = await theElement("depot.core.Stock", "TYPE");
  assert.equal(element.referencesRead, false);
  // `for`, the `if` inside it, and `||`.
  assert.equal(listed.measures.complexity.cognitive, 4);
  assert.equal(listed.measures.fan, undefined, "not 0, which would say that nothing uses it");
  const kotlin = await theElement("depot.core.Label", "TYPE");
  assert.equal(kotlin.element.referencesRead, true);
  assert.equal(kotlin.listed.measures.fan.fanIn, 1);
});
