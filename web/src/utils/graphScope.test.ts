import { describe, expect, test } from "vitest";
import { graphResponse, graphNode } from "../test/graphApi";
import { drillLevel, graphData, levelsInside, parseLevel, topLevel } from "./graphScope";

describe("levels", () => {
  test("offers only those finer than the scope", () => {
    expect(levelsInside(undefined)).toEqual(["MODULE", "NAMESPACE", "FILE"]);
    expect(levelsInside("MODULE")).toEqual(["NAMESPACE", "FILE", "DECLARATION", "MEMBER"]);
    expect(levelsInside("NAMESPACE")).toEqual(["FILE", "DECLARATION", "MEMBER"]);
    expect(levelsInside("FILE")).toEqual(["DECLARATION", "MEMBER"]);
    expect(levelsInside("TYPE")).toEqual(["MEMBER"]);
  });

  test("opens an element one level down, and nothing for what holds nothing", () => {
    expect(drillLevel("MODULE")).toBe("NAMESPACE");
    expect(drillLevel("NAMESPACE")).toBe("FILE");
    expect(drillLevel("FILE")).toBe("DECLARATION");
    expect(drillLevel("EXTENSION")).toBe("MEMBER");
    expect(drillLevel("CALLABLE")).toBeNull();
    expect(drillLevel("VALUE")).toBeNull();
  });

  test("reads a level from the address, and shows packages for one that needs a scope", () => {
    expect(parseLevel("FILE")).toBe("FILE");
    expect(parseLevel("file")).toBeUndefined();
    expect(parseLevel(null)).toBeUndefined();
    expect(topLevel("MODULE")).toBe("MODULE");
    expect(topLevel("MEMBER")).toBe("NAMESPACE");
    expect(topLevel(undefined)).toBe("NAMESPACE");
  });
});

describe("graphData", () => {
  test("writes out what a name hides, names the nameless and marks the context", () => {
    const answer = graphResponse({
      nodes: [graphNode(1, { name: "a\u202Eb", kind: "kotlin.enum_class", parent: { id: 9, name: "p\u200B" } })],
      contextNodes: [graphNode(2, { name: "" })],
      edges: [{ sourceId: 1, targetId: 2, counts: [{ category: "CALL", certainty: "EXACT", count: 3 }] }],
    });

    const { nodes, edges } = graphData(answer, new Map([["kotlin.enum_class", "enum class"]]), "(no name)");

    expect(nodes[0]).toMatchObject({
      id: "1",
      name: "a\\u202Eb",
      kindLabel: "enum class",
      parent: { id: "9", name: "p\\u200B" },
      context: false,
    });
    expect(nodes[1]).toMatchObject({ id: "2", name: "(no name)", kindLabel: undefined, parent: null, context: true });
    expect(edges).toEqual([
      { sourceId: "1", targetId: "2", counts: [{ category: "CALL", certainty: "EXACT", count: 3 }] },
    ]);
  });
});
