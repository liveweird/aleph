import { describe, expect, test } from "vitest";
import { queryCompletions, type QueryVocabulary } from "./queryCompletion";

const vocabulary: QueryVocabulary = {
  elementKinds: [
    { kind: "kotlin.class", label: "Class" },
    { kind: "kotlin.function", label: "Function" },
  ],
  dependencyKinds: [{ kind: "kotlin.calls", label: "calls" }],
};

const offered = (text: string, explicit = false) =>
  queryCompletions(text, vocabulary, explicit)?.options.map((option) => option.label);
const replaced = (text: string) => {
  const result = queryCompletions(text, vocabulary);
  return result && text.slice(result.from);
};

describe("queryCompletions", () => {
  test("offers labels after a colon and a bar, the neutral words and the kinds", () => {
    expect(offered("MATCH (a:")).toContain("type");
    expect(offered("MATCH (a:")).toContain("kotlin.class");
    expect(offered("MATCH (a:type|ca")).toEqual(["callable"]);
    expect(offered("MATCH (:kotlin.f")).toEqual(["kotlin.function"]);
    expect(replaced("MATCH (:kotlin.f")).toBe("kotlin.f");
    expect(queryCompletions("MATCH (a:kotlin.c", vocabulary)?.options[0]).toEqual({
      label: "kotlin.class",
      detail: "Class",
    });
  });

  test("offers edge types inside the brackets of an edge", () => {
    expect(offered("MATCH (a)-[:ca")).toEqual(["calls"]);
    expect(offered("MATCH (a)-[:kotlin.")).toEqual(["kotlin.calls"]);
    expect(offered("MATCH (a)-[r:depends|cont")).toEqual(["contains"]);
  });

  test("offers the properties after a variable and its dot, inside EXISTS too", () => {
    expect(offered("MATCH (f) WHERE f.cog")).toEqual(["cognitive"]);
    expect(offered("MATCH (f) WHERE NOT (f.fan")).toEqual(["fanIn", "fanOut"]);
    expect(offered("MATCH (f) WHERE EXISTS { (f)-->(g) WHERE g.de")).toEqual(["depIn", "depOut"]);
    expect(replaced("MATCH (f) WHERE f.cog")).toBe("cog");
  });

  test("offers the names of a property map, which an edge has one of", () => {
    expect(offered("MATCH (t:type {na")).toEqual(["name"]);
    expect(offered("MATCH (t {name: 'x', ki")).toEqual(["kind"]);
    expect(offered("MATCH (a)-[:calls {")).toEqual(["certainty"]);
  });

  test("offers the words of a property that takes one of a set", () => {
    expect(offered("MATCH (x) WHERE x.category = ")).toContain("'callable'");
    expect(offered("MATCH (x) WHERE x.origin <> ")).toEqual(["'written'", "'generated'", "'synthesized'"]);
    expect(offered("MATCH (x) WHERE x.visibility IN [")).toContain("'subtypes'");
    expect(offered("MATCH (x) WHERE x.abstractness IN ['open', ")).toContain("'final'");
    expect(offered("MATCH (x) WHERE x.kind != 'kot")).toEqual(["'kotlin.class'", "'kotlin.function'"]);
    expect(replaced("MATCH (x) WHERE x.kind != 'kot")).toBe("'kot");
    expect(offered("MATCH (x) WHERE x.test = f")).toEqual(["true", "false"]);
    expect(offered("MATCH (x {category: ")).toContain("'type'");
    expect(offered("MATCH (a)-[:calls {certainty: '")).toEqual(["'exact'", "'container'", "'candidate'", "'any'"]);
  });

  test("offers the next clause, at the start only when asked for", () => {
    expect(offered("M")).toEqual(["MATCH"]);
    expect(offered("MATCH (a) wh")).toEqual(["WHERE"]);
    expect(offered("MATCH (a) WHERE EXISTS { (a)-->() } R")).toEqual(["RETURN"]);
    expect(offered("MATCH (a) ")).toBeUndefined();
    expect(offered("", true)).toEqual(["MATCH", "WHERE", "RETURN"]);
  });

  test("offers nothing where it cannot tell", () => {
    for (const text of [
      "MATCH (a) WHERE a.name = ",
      "MATCH (a) WHERE a.size > 1 AND ",
      "MATCH (a) WHERE a.size IN [1, ",
      "MATCH (a) WHERE a.category IN ",
      "MATCH (a) WHERE 'f.",
      "MATCH (a) WHERE 1.",
      "MATCH (a)-[:calls*1..",
      "MATCH (a) WHERE (a.name = 'x:",
      "RETURN x",
    ]) {
      expect(offered(text), text).toBeUndefined();
    }
  });
});
