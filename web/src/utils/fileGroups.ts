// The picture of files in groups: which box and cell each square stands in, and which packages have a hue.
import type { FileGroups, GroupedFile } from "../api/fileGroups";
import { revealHidden } from "./hiddenText";
import { withoutCommonStart } from "./packageNames";

/** What makes a box: the files that use each other, or the package that holds them. */
export type Grouping = "coupling" | "package";

export const parseGrouping = (value: string | null): Grouping | undefined =>
  value === "coupling" || value === "package" ? value : undefined;

/** The whole repository is looked at by coupling; the inside of a place by the packages in it. */
export const defaultGrouping = (scopeId: number | undefined): Grouping =>
  scopeId === undefined ? "coupling" : "package";

/** From this share of the runs on a file is steady in its group. */
const STEADY = 70;
/** A cell of fewer files is folded into one with the others like it. */
const SMALL = 3;
/** A box of this many cells or fewer shows each of them, however small. */
const FEW = 3;

/** Whether a file is drawn hollow. One that is tied to no other file has no group to be unsteady in. */
export const isUnsteady = (file: GroupedFile) => file.together !== undefined && file.together < STEADY;

/** What a box or a cell is of. `others` stands for several packages or groups too small to have a cell each. */
export type About =
  | { kind: "group"; id: number }
  | { kind: "package"; id: number }
  | { kind: "homeless" }
  | { kind: "unsettled" }
  | { kind: "loose" }
  | { kind: "others"; of: number };

export interface Cell {
  key: string;
  about: About;
  files: GroupedFile[];
}

export interface Box {
  key: string;
  about: About;
  /** How many files its cells hold. */
  files: number;
  cells: Cell[];
}

export interface Named {
  /** As the API gives it; the qualified name where nothing shorter tells the package apart. */
  full: string;
  /** Without what all packages of the answer begin with. */
  short: string;
  /** The module that holds it, told where another package has the name. */
  module?: string;
}

/** How often each of [keys] is there. */
function tallied(keys: readonly string[]): Map<string, number> {
  const times = new Map<string, number>();
  for (const key of keys) times.set(key, (times.get(key) ?? 0) + 1);
  return times;
}

/** By package id, what each package is called, no two alike: two of one name are told apart by their modules. */
export function packageNames(data: { packages: FileGroups["packages"] }): Map<number, Named> {
  const short = withoutCommonStart(data.packages.map((one) => one.name));
  const names = tallied(data.packages.map((one) => one.name));
  const inModules = tallied(data.packages.map((one) => JSON.stringify([one.name, one.module])));
  return new Map(
    data.packages.map(({ id, name, qualifiedName, module }): [number, Named] => {
      if (names.get(name) === 1) return [id, { full: name, short: short(name) }];
      if (module && inModules.get(JSON.stringify([name, module])) === 1) return [id, { full: name, short: short(name), module }];
      return [id, { full: qualifiedName, short: qualifiedName }];
    }),
  );
}

/** A package's name as one string, for a place that takes text only. */
export const packageText = (named: Named, form: "full" | "short") =>
  [named[form], ...(named.module === undefined ? [] : [named.module])].map(revealHidden).join(" · ");

/** How a group is called: its words, and what tells it from another that would read the same. */
export interface GroupName {
  words: string[];
  /** The group's most tied file: where it has no words, or another group has the same. */
  around?: string;
  /** Where even that reads the same: which of them this is, the largest first. */
  number?: number;
}

/** What [name] reads as, before any number. */
const reading = ({ words, around }: GroupName) => JSON.stringify([words, around]);

/** By what each of [names] reads as, those that read so. */
function alike(names: readonly GroupName[]): GroupName[][] {
  const found = new Map<string, GroupName[]>();
  for (const name of names) {
    const same = found.get(reading(name));
    if (same) same.push(name);
    else found.set(reading(name), [name]);
  }
  return [...found.values()].filter((same) => same.length > 1);
}

/**
 * By group id, the names of the groups to speak of, no two alike. A group that is not settled has no name here: its
 * files stand together as not settled, however many such groups there are.
 */
export function groupNames(data: FileGroups): Map<number, GroupName> {
  const settled = data.groups.filter((group) => group.settled);
  const central = new Map<number, string>(settled.map((group) => [group.id, group.centralFile.name]));
  const names = new Map<number, GroupName>(
    settled.map(({ id, words }) => [id, words.length > 0 ? { words } : { words, around: central.get(id) }]),
  );
  for (const same of alike([...names.values()])) {
    for (const [id, name] of names) if (same.includes(name)) name.around = central.get(id);
  }
  for (const same of alike([...names.values()])) {
    same.forEach((name, index) => (name.number = index + 1));
  }
  return names;
}

/** By file id, the files tied to it, the strongest first, which is the order of the answer. */
export function tiesOf(data: FileGroups): Map<number, number[]> {
  const ties = new Map<number, number[]>();
  const add = (from: number, to: number) => {
    const known = ties.get(from);
    if (known) known.push(to);
    else ties.set(from, [to]);
  };
  for (const { firstId, secondId } of data.ties) {
    add(firstId, secondId);
    add(secondId, firstId);
  }
  return ties;
}

const keyOf = (about: About) => ("id" in about ? `${about.kind} ${about.id}` : about.kind);

/** Where each about stands among others of the same size: packages by name, groups as the answer numbers them. */
function places(data: FileGroups): (about: About) => number {
  const packages = new Map(data.packages.map((one, index) => [one.id, index]));
  return (about) => {
    if (about.kind === "package") return packages.get(about.id) ?? packages.size;
    return about.kind === "group" ? about.id : Number.MAX_SAFE_INTEGER;
  };
}

/** [files] in one part for each thing they are of, the largest first. */
function partsBy(files: readonly GroupedFile[], of: (file: GroupedFile) => About, place: (about: About) => number): Cell[] {
  const parts = new Map<string, Cell>();
  for (const file of files) {
    const about = of(file);
    const key = keyOf(about);
    const part = parts.get(key);
    if (part) part.files.push(file);
    else parts.set(key, { key, about, files: [file] });
  }
  return [...parts.values()].sort((a, b) => b.files.length - a.files.length || place(a.about) - place(b.about));
}

/** The small cells of a crowded box as one. */
function folded(cells: Cell[]): Cell[] {
  if (cells.length <= FEW) return cells;
  const small = cells.filter((cell) => cell.files.length < SMALL);
  if (small.length < 2) return cells;
  const others: Cell = { key: "others", about: { kind: "others", of: small.length }, files: small.flatMap((cell) => cell.files) };
  return [...cells.filter((cell) => cell.files.length >= SMALL), others];
}

/** Squares of one colour stand together, the filled before the hollow. */
function ordered(cells: Cell[], place: (about: About) => number): Cell[] {
  const at = (file: GroupedFile) => place(packageOf(file));
  for (const cell of cells) {
    cell.files.sort(
      (a, b) => at(a) - at(b) || (b.together ?? -1) - (a.together ?? -1) || a.name.localeCompare(b.name) || a.id - b.id,
    );
  }
  return cells;
}

const packageOf = (file: GroupedFile): About =>
  file.packageId === undefined ? { kind: "homeless" } : { kind: "package", id: file.packageId };

/** The group a file is shown with: its own where that is one to speak of. */
function groupOf(data: FileGroups): (file: GroupedFile) => About {
  const settled = new Set(data.groups.filter((group) => group.settled).map((group) => group.id));
  return (file) => {
    if (file.groupId === undefined) return { kind: "loose" };
    return settled.has(file.groupId) ? { kind: "group", id: file.groupId } : { kind: "unsettled" };
  };
}

const AT_THE_END: readonly About["kind"][] = ["unsettled", "loose", "homeless"];
/** [cells] with what is no group and no package after the others, in the order of [AT_THE_END]. */
const atTheEnd = <T extends { about: About }>(cells: T[]): T[] =>
  cells.sort((a, b) => AT_THE_END.indexOf(a.about.kind) - AT_THE_END.indexOf(b.about.kind));

const boxOf = ({ key, about, files }: Cell, cells: Cell[]): Box => ({ key, about, files: files.length, cells });

/** The boxes of the picture, each with its cells: by coupling a box is a group, by package a package. */
export function boxesOf(data: FileGroups, by: Grouping): Box[] {
  const place = places(data);
  const group = groupOf(data);
  const [outer, inner] = by === "coupling" ? [group, packageOf] : [packageOf, group];
  return atTheEnd(partsBy(data.files, outer, place)).map((part) => {
    const cells = partsBy(part.files, inner, place);
    // What is not settled, tied to nothing or in no package is neither group nor package: never folded, never counted.
    const apart = cells.filter((cell) => AT_THE_END.includes(cell.about.kind));
    const rest = cells.filter((cell) => !apart.includes(cell));
    return boxOf(part, ordered([...folded(rest), ...atTheEnd(apart)], place));
  });
}

export interface GroupRow {
  key: string;
  about: About;
  files: number;
  /** How many of them are steady; nothing for files that have no group. */
  steady?: number;
  packages: { about: About; files: number }[];
}

/** The groups as a table: the boxes by coupling, with every package and none folded. */
export function groupRows(data: FileGroups): GroupRow[] {
  const place = places(data);
  return atTheEnd(partsBy(data.files, groupOf(data), place)).map(({ key, about, files }) => ({
    key,
    about,
    files: files.length,
    steady: about.kind === "loose" ? undefined : files.filter((file) => !isUnsteady(file)).length,
    packages: partsBy(files, packageOf, place).map((cell) => ({ about: cell.about, files: cell.files.length })),
  }));
}

/** A package that has one of the three hues. */
export interface Pick {
  packageId: number;
  hue: 0 | 1 | 2;
}

const HUES: readonly Pick["hue"][] = [0, 1, 2];

/** The three packages with the most files have a hue at first. The list is oldest first. */
export function openingPicks(data: FileGroups): Pick[] {
  return partsBy(data.files, packageOf, places(data))
    .flatMap(({ about }) => (about.kind === "package" ? [about.id] : []))
    .slice(0, HUES.length)
    .map((packageId, index) => ({ packageId, hue: HUES[index] }));
}

/**
 * Takes the hue of [packageId] away, or gives it one: a free one, else that of the package that has had it longest.
 * The others keep theirs, so that a colour follows its package.
 */
export function togglePick(picks: readonly Pick[], packageId: number): Pick[] {
  const without = picks.filter((pick) => pick.packageId !== packageId);
  if (without.length < picks.length) return without;
  const free = HUES.find((hue) => picks.every((pick) => pick.hue !== hue));
  if (free !== undefined) return [...picks, { packageId, hue: free }];
  const [oldest, ...rest] = picks;
  return [...rest, { packageId, hue: oldest.hue }];
}

/** How wide a cell's grid of squares is: a few in one row, more somewhat wider than tall. */
export const gridColumns = (files: number) => (files <= 5 ? Math.max(3, files) : Math.ceil(Math.sqrt(files * 1.9)));
