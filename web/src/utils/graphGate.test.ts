import { describe, expect, test } from "vitest";
import { graphGate } from "./graphGate";
import { LARGE_GRAPH_NODES } from "./graphLayout";

describe("graphGate", () => {
  test("lays out up to the limit and asks above it", () => {
    expect(graphGate({ drawnNodes: 0, showAll: false })).toBe("layout");
    expect(graphGate({ drawnNodes: LARGE_GRAPH_NODES, showAll: false })).toBe("layout");
    expect(graphGate({ drawnNodes: LARGE_GRAPH_NODES + 1, showAll: false })).toBe("large");
    expect(graphGate({ drawnNodes: 5000, showAll: false })).toBe("large");
  });

  test("Show everything bypasses the gate at any size", () => {
    expect(graphGate({ drawnNodes: LARGE_GRAPH_NODES + 1, showAll: true })).toBe("layout");
    expect(graphGate({ drawnNodes: 5000, showAll: true })).toBe("layout");
  });
});
