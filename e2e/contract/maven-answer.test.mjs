// What the API says of a Maven build with Java and Kotlin in one package (fixtures/maven). The numbers are counted by
// hand from its files. The two languages use each other, and every dependency asserted here is one the code leaves no
// doubt about.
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

const DESK = "api/src/main/java/depot/api/Desk.java";
const CRATE = "core/src/main/java/depot/core/Crate.java";
const LABELS = "core/src/main/kotlin/depot/core/Labels.kt";
const STOCK = "core/src/main/java/depot/core/Stock.java";
const STOCK_TEST = "core/src/test/java/depot/core/StockTest.java";

/**
 * Every place of a dependency between two elements of the repository. An element is named by its full name, a file by
 * its path, and one of two callables of a name by the parameter types in its key too.
 */
async function readPlaces() {
  const { token, params } = await theRevision();
  const { body } = await call("listElements", { token, params, query: { external: "false", pageSize: 100 }, expect: 200 });
  assert.equal(body.total, body.items.length);
  const callables = body.items.filter((/** @type {any} */ element) => element.category === "CALLABLE");
  const names = new Map();
  for (const element of body.items) {
    let name = element.category === "FILE" ? element.path : element.qualifiedName;
    if (callables.filter((/** @type {any} */ one) => one.qualifiedName === name).length > 1) {
      const answer = await call("getElement", { token, params: { ...params, elementId: element.id }, expect: 200 });
      name += answer.body.key.slice(answer.body.key.lastIndexOf("("));
    }
    names.set(element.id, name);
  }
  const places = new Map();
  const sources = ["FILE", "TYPE", "CALLABLE", "VALUE"];
  for (const element of body.items.filter((/** @type {any} */ one) => sources.includes(one.category))) {
    const { body: rows } = await call("listElementDependencies", {
      token, params: { ...params, elementId: element.id }, query: { direction: "OUTGOING", pageSize: 100 }, expect: 200,
    });
    assert.equal(rows.total, rows.items.length);
    for (const row of rows.items.filter((/** @type {any} */ one) => !one.element.external)) {
      const query = { level: rows.level, sourceId: element.id, targetId: row.element.id, pageSize: 100 };
      const { body: sites } = await call("listDependencySites", { token, params, query, expect: 200 });
      assert.equal(sites.total, sites.items.length);
      for (const site of sites.items) {
        const place = {
          path: site.path,
          line: site.line,
          source: names.get(site.source.id),
          kind: site.kind,
          target: names.get(site.target.id),
          certainty: site.certainty,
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

/** @param {{ path: string, line: number, source: string, kind: string, target: string, certainty: string }} place */
const told = (place) => `${place.path}:${place.line} ${place.source} ${place.kind} ${place.target} ${place.certainty}`;

/** @param {string[]} rows */
const exact = (...rows) => rows.map((row) => `${row} EXACT`).sort();

test("Java and Kotlin files are read, with their references", async () => {
  const { token, params } = await theRevision();
  const { body } = await call("listRevisionFiles", { token, params, query: { pageSize: 100 }, expect: 200 });
  const read = body.items.map((/** @type {any} */ file) => `${file.path} ${file.plugin} ${file.status} ${file.referencesRead}`).sort();
  assert.deepEqual(read, [
    "api/src/main/java/depot/api/Desk.java java INDEXED true",
    "api/src/main/java/depot/api/StockApi.java java INDEXED true",
    "core/src/main/java/depot/core/Crate.java java INDEXED true",
    "core/src/main/java/depot/core/Item.java java INDEXED true",
    "core/src/main/java/depot/core/Stock.java java INDEXED true",
    "core/src/main/kotlin/depot/core/Labels.kt kotlin INDEXED true",
    "core/src/test/java/depot/core/StockTest.java java INDEXED true",
    "tools/src/main/java/depot/tools/Counter.java java INDEXED true",
  ]);
  const revision = await call("getRevision", { token, params, expect: 200 });
  assert.equal(revision.body.files.indexed, 8);
  assert.equal(revision.body.files.withoutReferences, 0);
});

test("what Kotlin uses of Java is found", async () => {
  const fromKotlin = (await thePlaces()).filter((one) => one.path === LABELS && !one.target.startsWith("depot.core.Label"));
  assert.deepEqual(
    fromKotlin.map(told).sort(),
    exact(
      `${LABELS}:7 depot.core.label kotlin.parameter_type depot.core.Item`,
      // A record's component is read as a property.
      `${LABELS}:7 depot.core.label kotlin.reads depot.core.Item.name`,
      `${LABELS}:9 depot.core.held kotlin.parameter_type depot.core.Stock`,
      `${LABELS}:9 depot.core.held kotlin.calls depot.core.Stock.count`,
      `${LABELS}:11 depot.core.marked kotlin.parameter_type depot.core.Crate`,
      // A getter of Java, read as a property.
      `${LABELS}:11 depot.core.marked kotlin.calls depot.core.Crate.getMark`,
    ),
  );
});

test("what Java uses of Kotlin is found", async () => {
  const fromJava = (await thePlaces()).filter((one) => one.path.endsWith(".java") && /^depot\.core\.label/i.test(one.target));
  assert.deepEqual(
    fromJava.map(told).sort(),
    exact(
      `${CRATE}:7 depot.core.Crate.fill java.uses_type depot.core.Label`,
      `${CRATE}:7 depot.core.Crate.fill java.instantiates depot.core.Label.constructor`,
      `${CRATE}:8 depot.core.Crate.fill java.calls depot.core.Label.width`,
      // A function at the top of Labels.kt, through the class the compiler makes for the file.
      `${CRATE}:12 depot.core.Crate.getMark java.calls depot.core.label`,
      // A property, read through its getter.
      `${CRATE}:12 depot.core.Crate.getMark java.reads depot.core.Label.text`,
    ),
  );
});

test("an overload is chosen by the types of its arguments, also one inherited from another file", async () => {
  const found = await thePlaces();
  const overloaded = found.filter((one) => one.target.startsWith("depot.core.Stock.add("));
  assert.deepEqual(
    overloaded.map(told).sort(),
    exact(
      `${DESK}:11 depot.api.Desk.open java.calls depot.core.Stock.add(Item)`,
      `${CRATE}:6 depot.core.Crate.fill java.calls depot.core.Stock.add(String)`,
      `${STOCK}:19 depot.core.Stock.add(String) java.calls depot.core.Stock.add(Item)`,
      `${STOCK_TEST}:6 depot.core.StockTest.countsAName java.calls depot.core.Stock.add(Item)`,
    ),
  );
  assert.deepEqual(
    found.filter((one) => one.path === CRATE && one.kind === "java.extends").map(told),
    exact(`${CRATE}:4 depot.core.Crate java.extends depot.core.Stock`),
  );
});

test("a static import leads to the member it names, and so does the call by the bare name", async () => {
  const fromDesk = (await thePlaces()).filter((one) => one.path === DESK && one.target === "depot.core.Stock.empty");
  assert.deepEqual(
    fromDesk.map(told).sort(),
    exact(
      `${DESK}:3 ${DESK} java.imports depot.core.Stock.empty`,
      `${DESK}:10 depot.api.Desk.open java.calls depot.core.Stock.empty`,
    ),
  );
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
  assert.deepEqual(types, ["java.class Crate", "java.class Stock", "java.class StockTest", "java.record Item", "kotlin.class Label"]);
});

test("a module or package was read for its references when a file inside it was", async () => {
  const { token, params } = await theRevision();
  const { body } = await call("listElements", { token, params, query: { external: "false", pageSize: 100 }, expect: 200 });
  assert.equal(body.total, body.items.length);
  const holders = body.items.filter((/** @type {any} */ element) => element.category === "MODULE" || element.category === "NAMESPACE");
  assert.ok(holders.length > 0);
  // A source set has no fan numbers and says it all the same.
  const notRead = holders.filter((/** @type {any} */ element) => element.referencesRead !== true);
  assert.deepEqual(notRead.map((/** @type {any} */ element) => `${element.kind} ${element.qualifiedName} ${element.referencesRead}`), []);
});

test("a Java type has a complexity, and what uses it and what it uses are counted", async () => {
  const { listed, element } = await theElement("depot.core.Stock", "TYPE");
  assert.equal(element.referencesRead, true);
  // `for`, the `if` inside it, and `||`.
  assert.equal(listed.measures.complexity.cognitive, 4);
  // Used by Crate, Desk and `held`; what the test and the imports of a file say does not count. It uses Item.
  const fan = { fanIn: 3, fanOut: 1, possibleFanIn: 0, possibleFanOut: 0 };
  assert.deepEqual(listed.measures.fan, fan);
  assert.deepEqual(element.measures.fan, { ...fan, level: "DECLARATION" });
  // Used by `label` and, from Java, by Crate.
  const kotlin = await theElement("depot.core.Label", "TYPE");
  assert.equal(kotlin.element.referencesRead, true);
  assert.equal(kotlin.listed.measures.fan.fanIn, 2);
});
