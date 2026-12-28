// Where everything in the picture of a file's reach goes: its functions and values in the middle, the files they reached
// on both sides, grouped by what holds them.
import type { ElementReach, ReachedFile, ReachMember } from "../api/codeMap";

/** How many functions are drawn before the rest is folded into one row. */
export const MEMBERS_AT_ONCE = 16;
/** Narrower than this the three columns cannot be read: the picture scrolls instead. */
export const REACH_WIDTH = 760;

const ROW = 24;
const MEMBER_ROW = 26;
const FRAME_HEAD = 20;
const CENTRE_HEAD = 34;
const FRAME_GAP = 10;
const PAD = 5;

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface MemberPlace extends Rect {
  /** Starts with `m`; the one of a file starts with `f`, so that a function and a file never share one. */
  key: string;
  member: ReachMember;
  /** Its name, with the declaration it is in where another one has the same name. */
  label: string;
  files: number;
  direct: number;
}

interface FilePlace extends Rect {
  key: string;
  file: ReachedFile;
}

interface ReachLine {
  from: string;
  to: string;
  path: string;
  width: number;
  direct: boolean;
}

export interface ReachPicture {
  width: number;
  height: number;
  centre: Rect;
  members: MemberPlace[];
  /** The row that stands for the functions not drawn, and how many they are. */
  rest?: Rect & { key: string; count: number };
  frames: (Rect & { key: string; label: string })[];
  files: FilePlace[];
  lines: ReachLine[];
}

type Reached = Map<number, { changes: number; direct: boolean }>;
interface Row {
  key: string;
  member?: ReachMember;
  to: Reached;
}

/** The functions by how much went out of them, the strongest first. */
function rowsOf(reach: ElementReach): (Row & { member: ReachMember })[] {
  const to = new Map<number, Reached>(reach.members.map((member) => [member.id, new Map()]));
  const weight = new Map<number, number>();
  for (const { memberId, fileId, changes, direct } of reach.links) {
    to.get(memberId)?.set(fileId, { changes, direct });
    weight.set(memberId, (weight.get(memberId) ?? 0) + changes);
  }
  return reach.members
    .map((member) => ({ key: `m${member.id}`, member, to: to.get(member.id)! }))
    .sort((a, b) => weight.get(b.member.id)! - weight.get(a.member.id)! || b.to.size - a.to.size || a.member.id - b.member.id);
}

/** One row for many: along a line went at least as many changes as along the strongest of them. */
function folded(rows: readonly Row[]): Row {
  const to: Reached = new Map();
  for (const row of rows) {
    for (const [file, { changes, direct }] of row.to) {
      const known = to.get(file);
      to.set(file, { changes: Math.max(known?.changes ?? 0, changes), direct: direct || known?.direct === true });
    }
  }
  return { key: "rest", to };
}

/** The files by what holds them, the largest group first, shared out so that both sides are about as tall. */
function sidesOf(files: readonly ReachedFile[]) {
  const groups = new Map<string, { label: string; files: ReachedFile[] }>();
  for (const file of files) {
    const key = String(file.parent?.id ?? "");
    const group = groups.get(key) ?? { label: file.parent?.name ?? "", files: [] };
    group.files.push(file);
    groups.set(key, group);
  }
  const sides = [0, 1].map(() => ({ height: 0, groups: [] as { key: string; label: string; files: ReachedFile[] }[] }));
  const sorted = [...groups].sort(([, a], [, b]) => b.files.length - a.files.length || a.label.localeCompare(b.label));
  for (const [key, group] of sorted) {
    const side = sides[0].height <= sides[1].height ? sides[0] : sides[1];
    side.groups.push({ key, ...group });
    side.height += FRAME_HEAD + group.files.length * ROW + PAD + FRAME_GAP;
  }
  return sides;
}

export function layoutReach(reach: ElementReach, available: number, all: boolean): ReachPicture {
  const width = Math.max(available, REACH_WIDTH);
  const sideWidth = Math.round(Math.min(width * 0.27, 320));
  const centreWidth = Math.round(Math.min(width * 0.27, 320));
  const rows = rowsOf(reach);
  // Folding one alone would save nothing.
  const fold = !all && rows.length > MEMBERS_AT_ONCE + 1;
  const shown: Row[] = fold ? [...rows.slice(0, MEMBERS_AT_ONCE), folded(rows.slice(MEMBERS_AT_ONCE))] : rows;
  const names = new Map<string, number>();
  for (const { member } of rows) names.set(member.name, (names.get(member.name) ?? 0) + 1);

  const sides = sidesOf(reach.files);
  const centreHeight = CENTRE_HEAD + shown.length * MEMBER_ROW + PAD;
  const height = Math.max(centreHeight, ...sides.map((side) => side.height - FRAME_GAP)) + 2;
  const centre = { x: (width - centreWidth) / 2, y: (height - centreHeight) / 2, width: centreWidth, height: centreHeight };

  const picture: ReachPicture = { width, height, centre, members: [], frames: [], files: [], lines: [] };
  const ends = new Map<number, { x: number; y: number; right: boolean }>();
  sides.forEach((side, index) => {
    const right = index === 1;
    const x = right ? width - sideWidth : 0;
    let y = (height - (side.height - FRAME_GAP)) / 2;
    for (const group of side.groups) {
      const tall = FRAME_HEAD + group.files.length * ROW + PAD;
      picture.frames.push({ key: group.key, label: group.label, x, y, width: sideWidth, height: tall });
      group.files.forEach((file, row) => {
        const place = { x: x + PAD, y: y + FRAME_HEAD + row * ROW, width: sideWidth - 2 * PAD, height: ROW - 3 };
        picture.files.push({ key: `f${file.id}`, file, ...place });
        ends.set(file.id, { x: right ? place.x : place.x + place.width, y: place.y + place.height / 2, right });
      });
      y += tall + FRAME_GAP;
    }
  });

  const most = Math.max(2, ...reach.links.map((link) => link.changes));
  shown.forEach(({ key, member, to }, index) => {
    const place = { x: centre.x + PAD, y: centre.y + CENTRE_HEAD + index * MEMBER_ROW, width: centreWidth - 2 * PAD, height: MEMBER_ROW - 4 };
    if (member) {
      const twice = names.get(member.name)! > 1 && member.owner !== undefined;
      picture.members.push({
        key,
        member,
        label: twice ? `${member.owner}.${member.name}` : member.name,
        files: to.size,
        direct: [...to.values()].filter((one) => one.direct).length,
        ...place,
      });
    } else {
      picture.rest = { key, count: rows.length - MEMBERS_AT_ONCE, ...place };
    }
    const y = place.y + place.height / 2;
    // The strong lines come last, so that they lie over the faint ones.
    for (const [file, { changes, direct }] of [...to].sort(([, a], [, b]) => a.changes - b.changes)) {
      const end = ends.get(file);
      if (!end) continue;
      const x = end.right ? place.x + place.width : place.x;
      const half = (x + end.x) / 2;
      picture.lines.push({
        from: key,
        to: `f${file}`,
        path: `M${x},${y}C${half},${y} ${half},${end.y} ${end.x},${end.y}`,
        width: 1 + 7 * Math.sqrt((changes - 1) / (most - 1)),
        direct,
      });
    }
  });
  return picture;
}

/** The address of the picture for one file. */
export const reachPath = (repositoryId: number, revisionId: number, fileId: number) =>
  `/repositories/${repositoryId}/map/reach?revision=${revisionId}&file=${fileId}`;
