import { describe, expect, it } from "vitest";
import type { ElementReach } from "../api/codeMap";
import { layoutReach, MEMBERS_AT_ONCE, REACH_WIDTH } from "./reachLayout";

/** `count` functions; the function n reached the files 100 to 100 + n, each once, and the last file more often. */
function reachOf(count: number): ElementReach {
  const members = Array.from({ length: count }, (_, id) => ({ id: id + 1, name: `f${id + 1}`, kind: "kotlin.function", category: "CALLABLE" as const, line: id + 1, changes: 2 }));
  const files = Array.from({ length: count + 1 }, (_, n) => ({
    id: 100 + n, name: `U${n}.kt`, path: `src/U${n}.kt`, changes: 1, direct: true, parent: { id: n % 3, name: `p${n % 3}` },
  }));
  const links = members.flatMap(({ id }) =>
    Array.from({ length: id + 1 }, (_, n) => ({ memberId: id, fileId: 100 + n, changes: n === id ? 9 : 1, direct: n % 2 === 0 })),
  );
  return { members, files, links, totalFiles: files.length, truncated: false };
}

describe("layoutReach", () => {
  it("puts the functions in the middle, the strongest first, and shares the files out on both sides", () => {
    const picture = layoutReach(reachOf(4), 1000, false);
    expect(picture.members.map((one) => one.key)).toEqual(["m4", "m3", "m2", "m1"]);
    expect(picture.members[0]).toMatchObject({ files: 5, direct: 3 });
    expect(picture.rest).toBeUndefined();
    expect(new Set(picture.files.map((one) => one.x)).size).toBe(2);
    expect(picture.frames.map((frame) => frame.label).sort()).toEqual(["p0", "p1", "p2"]);
    for (const place of [...picture.files, ...picture.members]) {
      expect(place.y).toBeGreaterThanOrEqual(0);
      expect(place.y + place.height).toBeLessThanOrEqual(picture.height);
    }
    expect(picture.lines).toHaveLength(2 + 3 + 4 + 5);
    expect(Math.max(...picture.lines.map((line) => line.width))).toBe(8);
    expect(Math.min(...picture.lines.map((line) => line.width))).toBe(1);
  });

  it("folds the weakest into one row, unless all are asked for or only one would be", () => {
    const folded = layoutReach(reachOf(20), 1000, false);
    expect(folded.members).toHaveLength(MEMBERS_AT_ONCE);
    expect(folded.rest?.count).toBe(4);
    // Their lines are drawn once for each file.
    expect(folded.lines.filter((line) => line.from === "rest")).toHaveLength(5);
    expect(layoutReach(reachOf(20), 1000, true).members).toHaveLength(20);
    expect(layoutReach(reachOf(MEMBERS_AT_ONCE + 1), 1000, false).rest).toBeUndefined();
  });

  it("names the declaration only where two functions share a name, and leaves out a line to a file not drawn", () => {
    const reach = reachOf(3);
    reach.members[0] = { ...reach.members[0], name: "same", owner: "One" };
    reach.members[1] = { ...reach.members[1], name: "same", owner: "Two" };
    reach.members[2] = { ...reach.members[2], owner: "Two" };
    reach.links.push({ memberId: 1, fileId: 999, changes: 1, direct: true });
    const picture = layoutReach(reach, 100, false);
    expect(picture.members.map((one) => one.label).sort()).toEqual(["One.same", "Two.same", "f3"]);
    expect(picture.lines.some((line) => line.to === "f999")).toBe(false);
    expect(picture.width).toBe(REACH_WIDTH);
  });

  it("draws an only line that one change went along", () => {
    const one = reachOf(1);
    one.links = [{ memberId: 1, fileId: 100, changes: 1, direct: true }];
    expect(layoutReach(one, 1000, false).lines[0].width).toBe(1);
  });
});
