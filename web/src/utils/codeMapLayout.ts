// Where everything on the code map goes: nested rectangles, each as large as the lines of the files drawn in it.
import type { CodeMap, MapContainer, MapFile } from "../api/codeMap";

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A module or package. `head` is the height of the strip with its name, 0 where there is no room for one. */
export interface MapBox extends Rect {
  container: MapContainer;
  label: string;
  head: number;
}

export interface MapTile extends Rect {
  file: MapFile;
}

export interface MapLayout {
  boxes: MapBox[];
  tiles: MapTile[];
  /** How many of the files are too small here to be seen. */
  unseen: number;
}

interface Branch {
  container: MapContainer;
  label: string;
  children: Node[];
  weight: number;
}
type Node = Branch | { file: MapFile; weight: number };

const GAP = 1;
const HEAD = { MODULE: 20, other: 17 };
/** Narrower or lower than this, a box has no strip. */
const HEAD_ROOM = { width: 34, height: 12 };
const SEEN = 4;

const idOf = (node: Node) => ("file" in node ? node.file.id : node.container.id);

/**
 * Rows whose rectangles are as near to squares as they get (Bruls, Huizing and van Wijk, "Squarified treemaps"). The
 * same input always gives the same picture, so that a place on the map can be remembered.
 */
export function squarify<T extends { weight: number }>(items: readonly T[], area: Rect): (Rect & { item: T })[] {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  if (total <= 0 || area.width <= 0 || area.height <= 0) return [];
  const scale = (area.width * area.height) / total;
  const placed: (Rect & { item: T })[] = [];
  let { x, y, width, height } = area;
  let next = 0;
  while (next < items.length) {
    const side = Math.min(width, height);
    const row: { item: T; size: number }[] = [];
    let sum = 0;
    let worst = Infinity;
    while (next < items.length) {
      const size = items[next].weight * scale;
      const grown = sum + size;
      // The items come largest first, so that the first of a row is its largest and the new one its smallest.
      const largest = row[0]?.size ?? size;
      const ratio = Math.max((side * side * largest) / (grown * grown), (grown * grown) / (side * side * size));
      if (row.length > 0 && ratio > worst) break;
      row.push({ item: items[next], size });
      sum = grown;
      worst = ratio;
      next += 1;
    }
    const thickness = side > 0 ? sum / side : 0;
    let along = 0;
    const lying = width < height;
    for (const { item, size } of row) {
      const length = thickness > 0 ? size / thickness : 0;
      placed.push(
        lying
          ? { item, x: x + along, y, width: length, height: thickness }
          : { item, x, y: y + along, width: thickness, height: length },
      );
      along += length;
    }
    if (lying) {
      y += thickness;
      height -= thickness;
    } else {
      x += thickness;
      width -= thickness;
    }
  }
  return placed;
}

const separatorOf = (name: string) => ["::", "/", "."].find((one) => name.includes(one));

/** By id, what each package is called without what all of them begin with. */
function shortNames(containers: readonly MapContainer[]): Map<number, string> {
  const packages = containers.filter((one) => one.category === "NAMESPACE").map((one) => one.name);
  const separator = packages.map(separatorOf).find((one) => one !== undefined);
  let common = 0;
  if (separator !== undefined && packages.length > 1) {
    const [first, ...rest] = packages.map((name) => name.split(separator));
    const at = first.findIndex((segment, index) => rest.some((other) => other[index] !== segment));
    common = at === -1 ? first.length : at;
  }
  const short = ({ name, category }: MapContainer) =>
    (category === "NAMESPACE" && separator !== undefined && name.split(separator).slice(common).join(separator)) || name;
  return new Map(containers.map((one) => [one.id, short(one)]));
}

function treeOf(map: CodeMap): Node[] {
  const names = shortNames(map.containers);
  const branches = new Map<number, Branch>(
    map.containers.map((container) => [
      container.id,
      { container, label: names.get(container.id)!, children: [], weight: 0 },
    ]),
  );
  const top: Node[] = [];
  const under = (parentId: number | undefined) =>
    (parentId === undefined ? undefined : branches.get(parentId)?.children) ?? top;
  // An empty file still is a file.
  for (const file of map.files) under(file.parentId).push({ file, weight: Math.max(file.lines, 1) });
  for (const branch of branches.values()) under(branch.container.parentId).push(branch);
  const settle = (nodes: Node[]): number => {
    for (const node of nodes) if ("children" in node) node.weight = settle(node.children);
    nodes.sort((a, b) => b.weight - a.weight || idOf(a) - idOf(b));
    return nodes.reduce((sum, node) => sum + node.weight, 0);
  };
  settle(top);
  return top;
}

/** What is drawn inside a box: a module that holds nothing but one part of itself is drawn as that part. */
function shownIn(branch: Branch): Node[] {
  const [only] = branch.children;
  const single = branch.children.length === 1 && "children" in only;
  return single && branch.container.category === "MODULE" && only.container.category === "MODULE"
    ? shownIn(only)
    : branch.children;
}

export function layoutMap(map: CodeMap, width: number, height: number): MapLayout {
  const boxes: MapBox[] = [];
  const tiles: MapTile[] = [];
  const place = (nodes: Node[], area: Rect) => {
    for (const { item, ...rect } of squarify(nodes, area)) {
      const inner = {
        x: rect.x + GAP,
        y: rect.y + GAP,
        width: Math.max(rect.width - 2 * GAP, 0),
        height: Math.max(rect.height - 2 * GAP, 0),
      };
      if ("file" in item) {
        tiles.push({ file: item.file, ...inner });
        continue;
      }
      const module = item.container.category === "MODULE";
      const strip = module ? HEAD.MODULE : HEAD.other;
      const head = inner.width > HEAD_ROOM.width && inner.height > strip + HEAD_ROOM.height ? strip : 0;
      const pad = module ? 3 : 2;
      boxes.push({ container: item.container, label: item.label, head, ...inner });
      place(shownIn(item), {
        x: inner.x + pad,
        y: inner.y + (head || pad),
        width: inner.width - 2 * pad,
        height: inner.height - pad - (head || pad),
      });
    }
  };
  // What everything lies in needs no frame of its own: the breadcrumbs name it.
  let top = treeOf(map);
  while (top.length === 1 && "children" in top[0]) top = shownIn(top[0]);
  place(top, { x: 0, y: 0, width, height });
  const seen = tiles.filter((tile) => tile.width >= SEEN && tile.height >= SEEN).length;
  return { boxes, tiles, unseen: map.files.length - seen };
}

export type Arrow = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown";
const DIRECTIONS: Record<Arrow, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
export const isArrow = (key: string): key is Arrow => key in DIRECTIONS;

/** The nearest place in the direction of the arrow, where what lies off to the side counts as further away. */
export function nextPlace<T extends Rect>(from: Rect, arrow: Arrow, places: readonly T[]): T | undefined {
  const [right, down] = DIRECTIONS[arrow];
  const middle = (rect: Rect) => [rect.x + rect.width / 2, rect.y + rect.height / 2];
  const [x, y] = middle(from);
  let best: T | undefined;
  let least = Infinity;
  for (const place of places) {
    const [px, py] = middle(place);
    const ahead = (px - x) * right + (py - y) * down;
    const aside = Math.abs((px - x) * down) + Math.abs((py - y) * right);
    const distance = ahead + 2.5 * aside;
    if (ahead > 1 && distance < least) {
      least = distance;
      best = place;
    }
  }
  return best;
}

/**
 * A name on as many lines as there is room for, broken only where a new word of it begins; none where a word does not
 * fit. The width of the letters is estimated, a little too wide rather than too narrow.
 */
export function nameLines(name: string, width: number, lines: number, size: number): string[] {
  const letters = Math.floor(width / (size * 0.56));
  const written: string[] = [];
  for (const word of name.split(/(?<=[a-z0-9])(?=[A-Z])|(?<=[-_.])/)) {
    const last = written.length - 1;
    if (last >= 0 && written[last].length + word.length <= letters) {
      written[last] += word;
      continue;
    }
    if (word.length > letters || written.length >= lines) return [];
    written.push(word);
  }
  return written;
}

/** A file's name without what says its type, which is the same for most of them. */
export const stem = (name: string) => name.replace(/(?<=.)\.[^.]+$/, "");
