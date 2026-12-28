// What is written on an element's box: the part of its name that tells it apart, not what its neighbours share.
import type { ElementCategory, GraphElement } from "./graphModel";

/** About what one line of a box holds, in characters. */
const LINE = 17;
/** Two lines of it: what is longer is cut in the middle. */
const MOST = 2 * LINE;
/** The trailing segments a long container name keeps. */
const KEPT = 2;

const CONTAINERS: ReadonlySet<ElementCategory> = new Set(["MODULE", "NAMESPACE", "FILE"]);

export interface NodeName {
  /** As written on the box. */
  text: string;
  /** The whole name behind it, for the accessible name. */
  full: string;
  /** What separates its segments, after which a line may break. */
  separator?: string;
}

interface Candidate {
  id: string;
  name: string;
  qualified: string;
  separator?: string;
  /** The qualified name's segments, or the name's own where it is no ending of the qualified one. */
  segments: string[];
  /** How many of them the name itself is, and how many are written. */
  own: number;
  written: number;
  /** The frame that names are told apart within, and no further. "" for the picture as a whole. */
  frame: string;
  /** Whether its frame says a part of the name, which the box then leaves out. */
  relative: boolean;
}

/** What every package of a frame begins with, which the frame says once. */
export interface FramePrefix {
  /** As written at the frame, such as `dev.aleph.shop`. */
  text: string;
  separator: string;
}

/** What parts the segments of [qualified]. A dot in a file's name is its extension, not a segment. */
export const separatorOf = (qualified: string, category: ElementCategory) =>
  (category === "FILE" ? ["/"] : ["::", "/", "."]).find((one) => qualified.includes(one));

/**
 * By frame (the parent's id), the segments that all of its packages begin with: of a frame that holds packages alone,
 * two or more of them.
 */
export function framePrefixes(elements: readonly GraphElement[]): Map<string, FramePrefix> {
  const frames = new Map<string, GraphElement[]>();
  for (const element of elements) {
    if (element.parent) frames.set(element.parent.id, [...(frames.get(element.parent.id) ?? []), element]);
  }
  const prefixes = new Map<string, FramePrefix>();
  for (const [frame, members] of frames) {
    if (members.length < 2 || members.some((member) => member.category !== "NAMESPACE")) continue;
    const separator = members.map((m) => separatorOf(m.name, m.category)).find((one) => one !== undefined);
    if (separator === undefined) continue;
    const [first, ...rest] = members.map((member) => member.name.split(separator));
    const at = first.findIndex((segment, index) => rest.some((other) => other[index] !== segment));
    const common = at === -1 ? first : first.slice(0, at);
    if (common.length > 0) prefixes.set(frame, { text: common.join(separator), separator });
  }
  return prefixes;
}

/** The separator is the qualified name's own. A dot in a file's name is its extension, not a segment. */
function candidate(element: GraphElement, prefix: FramePrefix | undefined): Candidate {
  const { id, category } = element;
  const qualified = element.qualifiedName ?? element.name;
  // The package that is the prefix itself keeps its name.
  const relative = prefix !== undefined && element.name.startsWith(prefix.text + prefix.separator);
  const name = relative ? element.name.slice(prefix.text.length + prefix.separator.length) : element.name;
  const separator = relative ? prefix.separator : separatorOf(qualified, category);
  const parts = separator ? name.split(separator) : [name];
  const ends = !relative && separator !== undefined && (qualified === name || qualified.endsWith(separator + name));
  const segments = ends ? qualified.split(separator) : parts;
  const own = parts.length;
  let written = own;
  if (CONTAINERS.has(category) && [...name].length > LINE) {
    written = Math.min(own, KEPT);
    if ([...parts.slice(-written).join(separator)].length > MOST) written = 1;
  }
  const frame = relative ? element.parent!.id : "";
  return { id, name: relative ? element.name : name, qualified, separator, segments, own, written, frame, relative };
}

/** An element's own name stands as it is; "…" marks a name that lost segments, its own or those around it. */
function segmentsWritten({ segments, separator, own, written }: Candidate): string {
  const tail = segments.slice(-written).join(separator);
  return written < own || (written > own && written < segments.length) ? `…${tail}` : tail;
}

function cutMiddle(text: string): string {
  const characters = [...text];
  if (characters.length <= MOST) return text;
  const tail = Math.floor((MOST - 1) / 2);
  return `${characters.slice(0, MOST - 1 - tail).join("")}…${characters.slice(-tail).join("")}`;
}

/** For names that differ only where the middle was cut: both ends, and the stretch where they part. */
function cutAround(text: string, at: number): string {
  const characters = [...text];
  const end = MOST / 3;
  return [characters.slice(0, end), characters.slice(at, at + end), characters.slice(-end)]
    .map((part) => part.join(""))
    .join("…");
}

/** How many characters all of [texts] begin with. */
function shared(texts: string[]): number {
  const [first, ...rest] = texts.map((text) => [...text]);
  const at = first.findIndex((character, index) => rest.some((other) => other[index] !== character));
  return at === -1 ? first.length : at;
}

/** Those of [all] that read alike, a leading "…" aside, and are not one and the same name. */
function alike(all: Candidate[], read: (one: Candidate) => string): Candidate[][] {
  const groups = new Map<string, Candidate[]>();
  for (const one of all) {
    const key = `${one.frame}\n${read(one).replace(/^…/, "")}`;
    groups.set(key, [...(groups.get(key) ?? []), one]);
  }
  return [...groups.values()].filter((group) => new Set(group.map((one) => one.qualified)).size > 1);
}

/** The ids of those that read what another, of another name, reads too, whatever the frames. */
function alikeAcross(all: Candidate[]): Set<string> {
  return new Set(alike(all.map((one) => ({ ...one, frame: "" })), segmentsWritten).flatMap((group) => group.map((one) => one.id)));
}

/**
 * The names for the boxes of one picture, by element id. A long container name loses its leading segments; a name that
 * two boxes would share gets segments back until they differ; only then is anything cut, in the middle. A package of a
 * frame that says what its packages begin with (`framePrefixes`) is written without that. With [withinFrames] every
 * frame says whose its boxes are, so that only the boxes of one frame have to differ.
 */
export function nodeNames(elements: readonly GraphElement[], withinFrames = false): Map<string, NodeName> {
  const prefixes = framePrefixes(elements);
  const all = elements.map((element) => {
    const one = candidate(element, element.parent ? prefixes.get(element.parent.id) : undefined);
    return withinFrames && element.parent ? { ...one, frame: element.parent.id } : one;
  });
  // What two boxes of different frames both read is still to be told apart where only one box is named.
  const ambiguous = withinFrames ? alikeAcross(all) : new Set<string>();
  for (let grew = true; grew; ) {
    grew = false;
    for (const group of alike(all, segmentsWritten)) {
      for (const one of group.filter((member) => member.written < member.segments.length)) {
        one.written += 1;
        grew = true;
      }
    }
  }
  const texts = new Map(all.map((one) => [one.id, cutMiddle(segmentsWritten(one))]));
  for (const group of alike(all, (one) => texts.get(one.id)!)) {
    const at = shared(group.map(segmentsWritten));
    for (const one of group) texts.set(one.id, cutAround(segmentsWritten(one), at));
  }
  return new Map(
    all.map((one) => [
      one.id,
      {
        text: texts.get(one.id)!,
        full: one.relative || one.written > one.own || ambiguous.has(one.id) ? one.qualified : one.name,
        separator: one.separator,
      },
    ]),
  );
}
