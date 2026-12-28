import { describe, expect, it } from "vitest";
import type { CodeMap, MapContainer } from "../api/codeMap";
import { layoutMap, nameLines, nextPlace, squarify, stem } from "./codeMapLayout";

const container = (id: number, name: string, category: MapContainer["category"], parentId?: number): MapContainer => ({
  id, name, category, parentId, kind: "jvm.package", files: 1, lines: 1,
});
const file = (id: number, lines: number, parentId?: number) => ({
  id, lines, parentId, name: `F${id}.kt`, path: `src/F${id}.kt`, test: false,
});
const map = (containers: MapContainer[], files: CodeMap["files"]): CodeMap => ({
  containers, files, totalFiles: files.length, totalLines: 0, truncated: false,
});
const area = (rect: { width: number; height: number }) => rect.width * rect.height;

describe("squarify", () => {
  const whole = { x: 0, y: 0, width: 600, height: 400 };

  it("gives every item its share of the area, inside it and without overlap", () => {
    const placed = squarify([6, 6, 4, 3, 2, 2, 1].map((weight) => ({ weight })), whole);
    for (const { item, ...rect } of placed) {
      expect(area(rect)).toBeCloseTo((item.weight / 24) * 240_000, 3);
      expect(rect.x + rect.width).toBeLessThanOrEqual(600.001);
      expect(rect.y + rect.height).toBeLessThanOrEqual(400.001);
    }
    for (const a of placed) {
      for (const b of placed.filter((one) => one !== a)) {
        const apart =
          a.x + a.width <= b.x + 0.001 || b.x + b.width <= a.x + 0.001 || a.y + a.height <= b.y + 0.001 || b.y + b.height <= a.y + 0.001;
        expect(apart).toBe(true);
      }
    }
  });

  it("draws nothing where there is no room or nothing to draw", () => {
    expect(squarify([{ weight: 1 }], { ...whole, width: 0 })).toEqual([]);
    expect(squarify([], whole)).toEqual([]);
  });
});

describe("layoutMap", () => {
  const two = [
    container(0, "app", "MODULE"),
    container(1, "main", "MODULE", 0),
    container(2, "dev.shop.cart", "NAMESPACE", 1),
    container(3, "dev.shop.pay.card", "NAMESPACE", 1),
  ];

  it("leaves out the frames around everything, and what all packages begin with", () => {
    const { boxes, tiles, unseen } = layoutMap(map(two, [file(4, 300, 2), file(5, 100, 2), file(6, 200, 3)]), 800, 600);
    expect(boxes.map((box) => box.label)).toEqual(["cart", "pay.card"]);
    expect(boxes.every((box) => box.head > 0)).toBe(true);
    expect(tiles.map((tile) => tile.file.id)).toEqual([4, 5, 6]);
    expect(area(tiles[0]) / area(tiles[1])).toBeCloseTo(3, 0);
    expect(unseen).toBe(0);
  });

  it("draws a module that is nothing but its one part as that part", () => {
    const beside = [...two, container(7, "core", "MODULE"), container(8, "bank", "NAMESPACE", 7)];
    const { boxes } = layoutMap(map(beside, [file(4, 300, 2), file(6, 200, 3), file(9, 100, 8)]), 800, 600);
    expect(boxes.map((box) => box.container.name)).toEqual(["app", "dev.shop.cart", "dev.shop.pay.card", "core", "bank"]);
  });

  it("counts what is too small to be seen, keeps an empty file, and draws nothing without a size", () => {
    const files = [file(4, 1_000_000), file(5, 0)];
    expect(layoutMap(map([], files), 300, 300)).toMatchObject({ unseen: 1, tiles: [{}, {}] });
    expect(layoutMap(map([], files), 0, 0)).toEqual({ boxes: [], tiles: [], unseen: 2 });
  });

  it("does not depend on the order in which the files come", () => {
    const files = [file(4, 300, 2), file(5, 300, 2), file(6, 200, 3)];
    expect(layoutMap(map(two, [...files].reverse()), 800, 600)).toEqual(layoutMap(map(two, files), 800, 600));
  });
});

describe("nextPlace", () => {
  const at = (x: number, y: number) => ({ x, y, width: 10, height: 10 });
  const places = [at(100, 0), at(60, 50), at(0, 100)];

  it("goes to the nearest in the direction, and nowhere past the edge", () => {
    expect(nextPlace(at(0, 0), "ArrowRight", places)).toBe(places[0]);
    expect(nextPlace(at(0, 0), "ArrowDown", places)).toBe(places[2]);
    expect(nextPlace(places[1], "ArrowUp", places)).toBe(places[0]);
    expect(nextPlace(places[1], "ArrowLeft", places)).toBe(places[2]);
    expect(nextPlace(at(100, 0), "ArrowUp", places)).toBeUndefined();
  });
});

describe("names on tiles", () => {
  it("break where a new word begins, and are left out where a word does not fit", () => {
    expect(nameLines("EntityService", 200, 2, 10)).toEqual(["EntityService"]);
    expect(nameLines("EntityService", 50, 2, 10)).toEqual(["Entity", "Service"]);
    expect(nameLines("EntityService", 50, 1, 10)).toEqual([]);
    expect(nameLines("EntityService", 30, 5, 10)).toEqual([]);
    expect(nameLines("user_name.gradle", 60, 3, 10)).toEqual(["user_name.", "gradle"]);
  });

  it("leave out the type of the file, but never the whole name", () => {
    expect(["Cart.kt", "build.gradle.kts", ".kt", "Makefile"].map(stem)).toEqual(["Cart", "build.gradle", ".kt", "Makefile"]);
  });
});
