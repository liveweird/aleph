import { describe, expect, test } from "vitest";
import { dependency, element } from "../test/graph";
import { isArrowKey, nextDependency, nodeTowards, readingOrder } from "./graphKeyboard";
import { drawnDependencies } from "./graphModel";

// a   b
// c   d     e
const POSITIONS = {
  d: { x: 300, y: 100 },
  a: { x: 0, y: 0 },
  e: { x: 600, y: 100 },
  c: { x: 0, y: 100 },
  b: { x: 300, y: 0 },
};

describe("moving with the arrows", () => {
  test("reads down each column in turn", () => {
    expect(readingOrder(POSITIONS)).toEqual(["a", "c", "b", "d", "e"]);
  });

  test("goes to the nearest node on that side, straying sideways counting double", () => {
    expect(nodeTowards(POSITIONS, "a", "ArrowRight")).toBe("b");
    expect(nodeTowards(POSITIONS, "c", "ArrowRight")).toBe("d");
    expect(nodeTowards(POSITIONS, "d", "ArrowLeft")).toBe("c");
    expect(nodeTowards(POSITIONS, "a", "ArrowDown")).toBe("c");
    expect(nodeTowards(POSITIONS, "d", "ArrowUp")).toBe("b");
  });

  test("stays put at an edge, or from a node that is not there", () => {
    expect(nodeTowards(POSITIONS, "a", "ArrowLeft")).toBeNull();
    expect(nodeTowards(POSITIONS, "gone", "ArrowLeft")).toBeNull();
  });

  test("knows its keys", () => {
    expect(isArrowKey("ArrowUp")).toBe(true);
    expect(isArrowKey("Enter")).toBe(false);
  });
});

describe("nextDependency", () => {
  const nodes = [element("a"), element("b"), element("c"), element("lone")];
  const dependencies = drawnDependencies(nodes, [dependency("b", "a"), dependency("a", "c"), dependency("b", "c")]);
  const edge = (sourceId: string, targetId: string) => ({ type: "edge" as const, sourceId, targetId });

  test("steps through a node's dependencies, outgoing first, and around", () => {
    expect(nextDependency(dependencies, "a", null, 1)).toMatchObject({ sourceId: "a", targetId: "c" });
    expect(nextDependency(dependencies, "a", edge("a", "c"), 1)).toMatchObject({ sourceId: "b", targetId: "a" });
    expect(nextDependency(dependencies, "a", edge("b", "a"), 1)).toMatchObject({ sourceId: "a", targetId: "c" });
  });

  test("steps backwards", () => {
    expect(nextDependency(dependencies, "a", null, -1)).toMatchObject({ sourceId: "b", targetId: "a" });
    expect(nextDependency(dependencies, "a", edge("a", "c"), -1)).toMatchObject({ sourceId: "b", targetId: "a" });
  });

  test("starts over from a selection that is not one of its own", () => {
    expect(nextDependency(dependencies, "a", edge("b", "c"), 1)).toMatchObject({ sourceId: "a", targetId: "c" });
    expect(nextDependency(dependencies, "a", { type: "node", id: "a" }, 1)).toMatchObject({ targetId: "c" });
  });

  test("has nothing for a node without dependencies", () => {
    expect(nextDependency(dependencies, "lone", null, 1)).toBeNull();
  });
});
