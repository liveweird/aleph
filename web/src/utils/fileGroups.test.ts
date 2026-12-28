import { describe, expect, test } from "vitest";
import type { FileGroups } from "../api/fileGroups";
import { fileGroup, fileGroups, groupedFile } from "../test/fileGroups";
import {
  boxesOf,
  defaultGrouping,
  gridColumns,
  groupNames,
  groupRows,
  isUnsteady,
  openingPicks,
  packageNames,
  packageText,
  parseGrouping,
  tiesOf,
  togglePick,
  type Box,
  type Pick,
} from "./fileGroups";

/** Boxes as lines of words: what each is of, how many it holds, and its cells with their files. */
const drawn = (boxes: Box[]) =>
  boxes.map((box) => [box.key, box.files, box.cells.map((cell) => `${cell.key}: ${cell.files.map((f) => f.id).join(" ")}`)]);

describe("the boxes by coupling", () => {
  test("are the settled groups, the largest first, then what is not settled and what is tied to nothing", () => {
    const boxes = boxesOf(fileGroups(), "coupling");
    expect(boxes.map((box) => [box.key, box.files])).toEqual([
      ["group 0", 8],
      ["group 1", 3],
      ["unsettled", 2],
      ["loose", 2],
    ]);
  });

  test("hold a cell for each package, and fold the small ones of a crowded box into one", () => {
    const [first, , unsettled, loose] = boxesOf(fileGroups(), "coupling");
    // The filled squares stand before the hollow one.
    expect(drawn([first])[0][2]).toEqual(["package 101: 1 2 4 3", "others: 7 8 5 6"]);
    expect(first.cells[1].about).toEqual({ kind: "others", of: 4 });
    expect(drawn([unsettled])[0][2]).toEqual(["package 102: 13 12"]);
    // A file without a package has a cell too.
    expect(drawn([loose])[0][2]).toEqual(["package 103: 14", "homeless: 15"]);
  });

  test("leave a box of three small packages as it is", () => {
    const data = fileGroups({
      files: [101, 102, 103].map((packageId, index) => groupedFile(index, `F${index}.kt`, { packageId })),
    });
    expect(boxesOf(data, "coupling")[0].cells).toHaveLength(3);
  });

  test("leave a crowded box of no small package as it is", () => {
    const data = fileGroups({
      files: [101, 102, 103, 104].flatMap((packageId) =>
        [1, 2, 3].map((n) => groupedFile(packageId * 10 + n, `F${n}.kt`, { packageId })),
      ),
    });
    expect(boxesOf(data, "coupling")[0].cells.map((cell) => cell.about.kind)).toEqual(["package", "package", "package", "package"]);
  });

  test("put a group the answer does not describe with what is not settled", () => {
    const data = fileGroups({ files: [groupedFile(1, "A.kt", { groupId: 77 })] });
    expect(boxesOf(data, "coupling").map((box) => box.key)).toEqual(["unsettled"]);
  });
});

describe("the boxes by package", () => {
  test("are the packages, the largest first, and last the files of none", () => {
    expect(boxesOf(fileGroups(), "package").map((box) => [box.key, box.files])).toEqual([
      ["package 101", 4],
      ["package 104", 4],
      ["package 102", 3],
      ["package 103", 2],
      ["package 105", 1],
      ["homeless", 1],
    ]);
  });

  test("hold a cell for each group, then what is not settled and what is tied to nothing", () => {
    const [, pay, db, mail] = boxesOf(fileGroups(), "package");
    expect(drawn([pay])[0][2]).toEqual(["group 1: 9 10 11", "group 0: 5"]);
    expect(drawn([db])[0][2]).toEqual(["group 0: 7", "unsettled: 13 12"]);
    expect(drawn([mail])[0][2]).toEqual(["group 0: 8", "loose: 14"]);
  });

  test("fold the small groups of a crowded package, never what is not settled or tied to nothing", () => {
    const data = fileGroups({
      groups: [0, 1, 2, 3, 4].map((id) => fileGroup(id, { settled: id < 4 })),
      files: [
        ...[0, 0, 0, 1, 2, 3, 4].map((groupId, index) => groupedFile(index, `F${index}.kt`, { groupId })),
        groupedFile(9, "Alone.kt", { groupId: undefined, together: undefined }),
      ],
    });
    expect(boxesOf(data, "package")[0].cells.map((cell) => cell.key)).toEqual(["group 0", "others", "unsettled", "loose"]);
  });
});

describe("files that lie in no package", () => {
  test("keep their own cell in a crowded box, and are not counted among the other packages", () => {
    const data = fileGroups({
      files: [101, 101, 101, 102, 103, 104, undefined].map((packageId, index) => groupedFile(index, `F${index}.kt`, { packageId })),
    });
    const [box] = boxesOf(data, "coupling");
    expect(box.cells.map((cell) => cell.about)).toEqual([
      { kind: "package", id: 101 },
      { kind: "others", of: 3 },
      { kind: "homeless" },
    ]);
  });
});

describe("two packages of one name", () => {
  const twin = (id: number, module?: string, qualifiedName = "dev.shop.cart") => ({ id, name: "dev.shop.cart", qualifiedName, module });
  const named = (...packages: FileGroups["packages"]) =>
    [...packageNames(fileGroups({ packages: [...packages, { id: 9, name: "dev.shop.pay", qualifiedName: "dev.shop.pay", module: ":server" }] })).values()];

  test("are told apart by their modules, and no other package is", () => {
    const [server, web, pay] = named(twin(1, ":server"), twin(2, ":web"));
    expect(server).toEqual({ full: "dev.shop.cart", short: "cart", module: ":server" });
    expect(web).toEqual({ full: "dev.shop.cart", short: "cart", module: ":web" });
    expect(pay).toEqual({ full: "dev.shop.pay", short: "pay" });
    expect([packageText(server, "full"), packageText(web, "short"), packageText(pay, "short")]).toEqual([
      "dev.shop.cart · :server",
      "cart · :web",
      "pay",
    ]);
  });

  test("go by their qualified names where the module says no more, or there is none", () => {
    const same = named(twin(1, ":app", "app/main.cart"), twin(2, ":app", "app/test.cart"), twin(3, undefined, "lib.cart"));
    expect(same.slice(0, 3)).toEqual(["app/main.cart", "app/test.cart", "lib.cart"].map((name) => ({ full: name, short: name })));
  });
});

describe("the rows of the table", () => {
  test("say of each group how many files and steady ones it has, and in which packages", () => {
    const rows = groupRows(fileGroups());
    expect(rows.map((row) => [row.key, row.files, row.steady])).toEqual([
      ["group 0", 8, 7],
      ["group 1", 3, 3],
      ["unsettled", 2, 1],
      ["loose", 2, undefined],
    ]);
    expect(rows[0].packages.map((held) => held.files)).toEqual([4, 1, 1, 1, 1]);
  });
});

describe("the colours", () => {
  test("open on the three packages with the most files", () => {
    expect(openingPicks(fileGroups())).toEqual([
      { packageId: 101, hue: 0 },
      { packageId: 104, hue: 1 },
      { packageId: 102, hue: 2 },
    ]);
  });

  test("are fewer where the files lie in fewer packages", () => {
    expect(openingPicks(fileGroups({ files: [groupedFile(1, "A.kt", { packageId: undefined })] }))).toEqual([]);
  });

  test("replace the oldest by a fourth, and leave the others their hue", () => {
    let picks: Pick[] = openingPicks(fileGroups());
    picks = togglePick(picks, 103);
    expect(picks).toEqual([
      { packageId: 104, hue: 1 },
      { packageId: 102, hue: 2 },
      { packageId: 103, hue: 0 },
    ]);
    picks = togglePick(picks, 105);
    expect(picks.map((pick) => [pick.packageId, pick.hue])).toEqual([
      [102, 2],
      [103, 0],
      [105, 1],
    ]);
  });

  test("are taken away by the same choice, and the free one is given next", () => {
    let picks = togglePick(openingPicks(fileGroups()), 104);
    expect(picks.map((pick) => pick.packageId)).toEqual([101, 102]);
    picks = togglePick(picks, 105);
    expect(picks.at(-1)).toEqual({ packageId: 105, hue: 1 });
  });
});

describe("the names of the groups", () => {
  const named = (groups: FileGroups["groups"]) => [...groupNames(fileGroups({ groups })).values()];
  const around = (id: number, name: string, words: string[]) => fileGroup(id, { words, centralFile: { id, name } });

  test("are their words, or their most tied file where they have none", () => {
    expect(named([around(0, "Cart.kt", ["cart"]), around(1, "Money.kt", [])])).toEqual([
      { words: ["cart"] },
      { words: [], around: "Money.kt" },
    ]);
  });

  test("tell two of the same words apart by their most tied file", () => {
    const groups = [around(0, "Routes.kt", ["feedback"]), around(1, "Feedback.tsx", ["feedback"]), around(2, "A.kt", ["auth"])];
    expect(named(groups)).toEqual([
      { words: ["feedback"], around: "Routes.kt" },
      { words: ["feedback"], around: "Feedback.tsx" },
      { words: ["auth"] },
    ]);
  });

  test("number those that read the same even so", () => {
    const groups = [around(0, "index.ts", []), around(1, "index.ts", []), around(2, "index.ts", ["web"]), around(3, "index.ts", ["web"])];
    expect(named(groups).map((name) => name.number)).toEqual([1, 2, 1, 2]);
  });

  test("are none for a group that is not settled, which takes no name from another either", () => {
    const groups = [around(0, "Cart.kt", ["cart"]), fileGroup(1, { words: ["cart"], settled: false })];
    expect(named(groups)).toEqual([{ words: ["cart"] }]);
  });
});

describe("many tiny groups that are not settled", () => {
  const tiny = Array.from({ length: 15 }, (_, index) => index + 1);
  const data = fileGroups({
    grain: "FINE",
    groups: [fileGroup(0), ...tiny.map((id) => fileGroup(id, { words: [], files: 2, settled: false }))],
    files: [
      groupedFile(100, "Cart.kt"),
      ...tiny.flatMap((id) => [groupedFile(id, `A${id}.kt`, { groupId: id }), groupedFile(20 + id, `B${id}.kt`, { groupId: id })]),
    ],
  });

  test("stand in one box, in one cell of a package and in one row", () => {
    // The box of what is not settled comes after the groups, however many files it has.
    expect(boxesOf(data, "coupling").map((box) => [box.key, box.files, box.cells.length])).toEqual([
      ["group 0", 1, 1],
      ["unsettled", 30, 1],
    ]);
    expect(boxesOf(data, "package")[0].cells.map((cell) => cell.key)).toEqual(["group 0", "unsettled"]);
    expect(groupRows(data).map((row) => row.key)).toEqual(["group 0", "unsettled"]);
  });
});

describe("the rest of the picture", () => {
  test("knows the files tied to each, the strongest first", () => {
    const ties = tiesOf(fileGroups());
    expect(ties.get(1)).toEqual([2, 3, 5, 9, 7]);
    expect(ties.get(9)).toEqual([1]);
    expect(ties.get(14)).toBeUndefined();
  });

  test("shortens the names of packages", () => {
    expect(packageNames(fileGroups()).get(101)).toEqual({ full: "dev.shop.cart", short: "cart" });
  });

  test("draws a file hollow below 70, and never one that has no group", () => {
    expect(isUnsteady(groupedFile(1, "A.kt", { together: 69 }))).toBe(true);
    expect(isUnsteady(groupedFile(1, "A.kt", { together: 70 }))).toBe(false);
    expect(isUnsteady(groupedFile(1, "A.kt", { together: undefined }))).toBe(false);
  });

  test("groups by coupling at the top and by package inside a place, unless asked", () => {
    expect([defaultGrouping(undefined), defaultGrouping(4)]).toEqual(["coupling", "package"]);
    expect([parseGrouping("package"), parseGrouping("coupling"), parseGrouping("size"), parseGrouping(null)]).toEqual([
      "package",
      "coupling",
      undefined,
      undefined,
    ]);
  });

  test("lays a cell out wider than tall", () => {
    expect([1, 4, 5, 6, 12, 200].map(gridColumns)).toEqual([3, 4, 5, 4, 5, 20]);
  });
});
