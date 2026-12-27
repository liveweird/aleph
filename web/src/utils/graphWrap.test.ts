import { describe, expect, test } from "vitest";
import {
  FIRST_VIEW,
  GRAPH_NODE_HEIGHT,
  GRAPH_NODE_WIDTH,
  layoutPositions,
  READABLE_ZOOM,
  type GraphPositions,
  type LayoutRequest,
} from "./graphLayout";
import { wrapWide } from "./graphWrap";

const ids = (count: number) => Array.from({ length: count }, (_, index) => `n${index}`);
/** A long row, as a layered layout of a chain comes out. */
const row = (names: string[]): GraphPositions =>
  Object.fromEntries(names.map((id, index) => [id, { x: index * 360, y: 0 }]));
const chain = (count: number, cluster: (index: number) => string | undefined = () => undefined): LayoutRequest => ({
  nodes: ids(count).map((id, index) => ({ id, cluster: cluster(index) })),
  edges: ids(count - 1).map((id, index) => ({ sourceId: id, targetId: `n${index + 1}` })),
});

function bounds(positions: GraphPositions, names = Object.keys(positions)) {
  const xs = names.map((id) => positions[id].x);
  const ys = names.map((id) => positions[id].y);
  return {
    left: Math.min(...xs),
    right: Math.max(...xs) + GRAPH_NODE_WIDTH,
    top: Math.min(...ys),
    bottom: Math.max(...ys) + GRAPH_NODE_HEIGHT,
  };
}

/** The zoom at which all of it fits the first view. */
function zoomOf(positions: GraphPositions) {
  const { left, right, top, bottom } = bounds(positions);
  return Math.min(FIRST_VIEW.width / (right - left), FIRST_VIEW.height / (bottom - top));
}

describe("wrapWide", () => {
  test("leaves alone what can be read as it is, and nothing at all", () => {
    const small = row(ids(3));

    expect(wrapWide(chain(3), small)).toBe(small);
    expect(wrapWide({ nodes: [], edges: [] }, {})).toEqual({});
  });

  test.each([20, 30, 37])("packs %i elements so that their names can be read", (count) => {
    const wrapped = layoutPositions(chain(count));

    expect(zoomOf(wrapped)).toBeGreaterThanOrEqual(READABLE_ZOOM);
    expect(new Set(Object.values(wrapped).map(({ x, y }) => `${x},${y}`)).size).toBe(count);
  });

  test("reads column by column in the order the layout had from left to right", () => {
    const names = ids(30);
    const wrapped = wrapWide(chain(30), row(names));

    for (const [index, id] of names.slice(1).entries()) {
      const before = wrapped[names[index]];
      expect(wrapped[id].x > before.x || (wrapped[id].x === before.x && wrapped[id].y > before.y)).toBe(true);
    }
  });

  test("keeps the elements of each frame together, the frames apart", () => {
    const request = chain(30, (index) => (index < 29 ? "server" : "core"));
    const wrapped = wrapWide(request, row(ids(30)));
    const server = bounds(wrapped, ids(29));

    expect(wrapped.n29.x).toBeGreaterThan(server.right + 40);
    expect(zoomOf(wrapped)).toBeGreaterThanOrEqual(READABLE_ZOOM);
  });
});
