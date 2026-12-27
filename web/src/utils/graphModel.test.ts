import { describe, expect, test } from "vitest";
import { dependency, element } from "../test/graph";
import { dependencyKey, drawnDependencies, kindWords, layoutRequest } from "./graphModel";

const NODES = [element("a", { parent: { id: "p", name: "pkg" } }), element("b"), element("c")];

describe("drawnDependencies", () => {
  test("draws one edge for an ordered pair, as sure as its surest row", () => {
    const [edge, back, ...rest] = drawnDependencies(NODES, [
      dependency("a", "b", ["CALL", "CANDIDATE", 9]),
      dependency("b", "a"),
      dependency("a", "b", ["TYPE_USE", "EXACT", 2], ["CALL", "EXACT", 5], ["ACCESS", "CONTAINER", 1]),
    ]);

    expect(rest).toHaveLength(0);
    expect(edge).toMatchObject({ key: dependencyKey("a", "b"), certainty: "EXACT", counted: 8 });
    // Surest first, then the largest.
    expect(edge.counts.map((c) => `${c.category} ${c.certainty}`)).toEqual([
      "CALL EXACT",
      "TYPE_USE EXACT",
      "ACCESS CONTAINER",
      "CALL CANDIDATE",
    ]);
    expect(back).toMatchObject({ sourceId: "b", targetId: "a" });
  });

  test("weighs candidates only where there is nothing else", () => {
    const [edge] = drawnDependencies(NODES, [
      dependency("a", "b", ["CALL", "CANDIDATE", 9], ["TYPE_USE", "CANDIDATE", 2]),
    ]);

    expect(edge).toMatchObject({ certainty: "CANDIDATE", counted: 11 });
  });

  test("leaves out ends that are not drawn, self-loops and empty counts", () => {
    expect(
      drawnDependencies(NODES, [
        dependency("a", "gone"),
        dependency("gone", "a"),
        dependency("a", "a"),
        dependency("a", "c", ["CALL", "EXACT", 0]),
      ]),
    ).toEqual([]);
  });
});

test("kindWords reads a kind without its plugin's prefix, whatever the plugin", () => {
  expect(kindWords("kotlin.enum_class")).toBe("enum class");
  expect(kindWords("jvm.gradle_module")).toBe("gradle module");
  expect(kindWords("rust.impl")).toBe("impl");
  expect(kindWords("bare")).toBe("bare");
});

test("layoutRequest carries ids and parents only, heaviest dependency first, so it survives structured clone", () => {
  const drawn = drawnDependencies(NODES, [dependency("a", "b"), dependency("b", "c", ["CALL", "EXACT", 5])]);
  const request = layoutRequest(NODES, drawn, { ranker: "tight-tree" });

  expect(request).toEqual({
    nodes: [{ id: "a", cluster: "p" }, { id: "b" }, { id: "c" }],
    edges: [
      { sourceId: "b", targetId: "c" },
      { sourceId: "a", targetId: "b" },
    ],
    options: { ranker: "tight-tree" },
  });
  expect(structuredClone(request)).toEqual(request);
});
