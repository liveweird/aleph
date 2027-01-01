import { describe, expect, it } from "vitest";
import type { TableRelation } from "../api/tables";
import { AUDIT, CARTS, ITEMS, LINKS, PAYMENTS, SHOP, table } from "../test/tables";
import { packageNames } from "./fileGroups";
import { HUB_HEIGHT, layoutRelations } from "./tableRelationsLayout";
import { groupsOf } from "./tables";

const groups = groupsOf(SHOP.tables, packageNames(SHOP));
const plain = new Map<number, string>();

const relation = (fromTableId: number, toTableId: number, certainty: TableRelation["certainty"] = "EXACT"): TableRelation => ({
  fromTableId,
  toTableId,
  sourceId: fromTableId * 100 + toTableId,
  sourceName: "key",
  certainty,
});

const group = (count: number) => [{ packageId: 1, tables: Array.from({ length: count }, (_, id) => table(id + 1, `t${id + 1}`, 1)) }];

describe("layoutRelations", () => {
  it("lists the tables that only refer on the left and boxes those referred to, by how far they refer on", () => {
    const picture = layoutRelations(groups, SHOP.relations, plain);
    const node = (id: number) => picture.nodes.find((one) => one.id === id)!;

    expect(picture.nodes.filter((one) => !one.hub).map((one) => one.id)).toEqual([LINKS, ITEMS]);
    expect(picture.headings.map((heading) => heading.packageId)).toEqual([2, 1]);
    // Payments refers to carts, so carts stands to the right of it.
    expect(node(CARTS).x).toBeGreaterThan(node(PAYMENTS).x);
    expect(node(PAYMENTS).x).toBeGreaterThan(node(ITEMS).x + node(ITEMS).width);
    expect(node(CARTS).referrers).toBe(3);
    expect(picture.lone.map((one) => one.id)).toEqual([AUDIT]);
    expect(picture.lines.map((line) => [line.from, line.to, line.candidate])).toEqual([
      [ITEMS, CARTS, false],
      [PAYMENTS, CARTS, true],
      [LINKS, CARTS, false],
      [LINKS, PAYMENTS, false],
    ]);
    for (const one of picture.nodes) {
      expect(one.y).toBeGreaterThanOrEqual(0);
      expect(one.y + one.height).toBeLessThanOrEqual(picture.height);
      expect(one.x + one.width).toBeLessThanOrEqual(picture.width);
    }
  });

  it("draws one line for a pair, dashed only where every relation is a candidate, and none to itself", () => {
    const picture = layoutRelations(
      group(2),
      [relation(1, 2, "CANDIDATE"), { ...relation(1, 2), sourceId: 9 }, relation(2, 2)],
      plain,
    );
    expect(picture.lines.map((line) => [line.from, line.to, line.candidate])).toEqual([[1, 2, false]]);
  });

  it("keeps the boxes of one column apart however many they are", () => {
    const picture = layoutRelations(
      group(40),
      Array.from({ length: 20 }, (_, index) => relation(index + 21, index + 1)),
      plain,
    );
    const tops = picture.nodes.filter((one) => one.hub).map((one) => one.y).sort((a, b) => a - b);
    expect(tops).toHaveLength(20);
    for (let index = 1; index < tops.length; index++) expect(tops[index] - tops[index - 1]).toBeGreaterThanOrEqual(HUB_HEIGHT);
    expect(tops[0]).toBeGreaterThanOrEqual(0);
    expect(tops.at(-1)! + HUB_HEIGHT).toBeLessThanOrEqual(picture.height);
  });

  it("draws a circle of references round the right of its boxes", () => {
    const picture = layoutRelations(group(2), [relation(1, 2), relation(2, 1)], plain);
    expect(picture.nodes.every((one) => one.hub)).toBe(true);
    expect(picture.lines).toHaveLength(2);
    expect(picture.lines.every((line) => line.path.startsWith("M"))).toBe(true);
  });

  it("narrows its boxes to the room there is, and no further than names fit", () => {
    const layout = (room?: number) => layoutRelations(groups, SHOP.relations, plain, room);
    const free = layout();
    const narrow = layout(free.width - 60);
    const least = layout(100);

    expect(layout(5000)).toEqual(free);
    expect(narrow.width).toBeLessThanOrEqual(free.width - 60);
    expect(narrow.nodes.find((one) => one.hub)!.width).toBeLessThan(free.nodes.find((one) => one.hub)!.width);
    expect(least.nodes.find((one) => one.hub)!.width).toBe(140);
    expect(least.width).toBeGreaterThan(100);
  });

  it("draws nothing where no table refers to another", () => {
    expect(layoutRelations(group(2), [], plain)).toMatchObject({ nodes: [], lines: [], headings: [] });
  });

  it("keeps apart the tables without a line: named by no relation, by their own, or by one with no table", () => {
    const fromNone = (toTableId: number) => ({ ...relation(0, toTableId), fromTableId: undefined });
    const picture = layoutRelations(
      group(6),
      [
        relation(1, 1),
        fromNone(2),
        relation(3, 3),
        fromNone(3),
        // A join whose ends are the joining table itself.
        { ...relation(4, 4), throughTableId: 4 },
        relation(6, 5),
        fromNone(5),
      ],
      plain,
    );
    const ids = (tables: { id: number }[]) => tables.map((one) => one.id);

    expect(ids(picture.lone)).toEqual([]);
    expect(ids(picture.selves)).toEqual([1, 4]);
    expect(ids(picture.unstarted)).toEqual([2, 3]);
    // One that a line reaches is in the picture, whatever else refers to it.
    expect(picture.nodes.map((one) => one.id).sort()).toEqual([5, 6]);
    expect(ids(layoutRelations(group(2), [], plain).lone)).toEqual([1, 2]);
  });

  it("is as wide in its list as the names and what tells them apart", () => {
    const width = (holders: Map<number, string>) =>
      layoutRelations(group(2), [relation(1, 2)], holders).nodes.find((one) => one.id === 1)!.width;

    expect(width(new Map([[1, "AHolderWithALongName"]]))).toBeGreaterThan(width(plain));
    // Only those in the list count, and no name makes it wider than its most.
    expect(width(new Map([[2, "AHolderWithALongName"]]))).toBe(width(plain));
    expect(width(new Map([[1, "x".repeat(200)]]))).toBe(width(new Map([[1, "x".repeat(100)]])));
  });
});
