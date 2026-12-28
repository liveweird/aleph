// The frames of a query's picture. An answer mixes levels, so that an element and what it holds can both be boxes, and
// containment is no line of the answer: it is read off the frames.
import type { ElementCategory, GraphElement } from "./graphModel";
import { separatorOf } from "./graphNames";

/** A file named after the one type in it: its frame would say nothing that the box does not. */
const saysNothing = (frame: string, name: string) => frame === name || frame.replace(/\.[^.]*$/, "") === name;

/**
 * The elements of an answer, each with the frame it is drawn in as its parent. What holds others of the answer stands in
 * a frame of its name with them, unless what holds it is in the answer too. Frames of one name are told apart.
 */
export function answerFrames(elements: readonly GraphElement[]): GraphElement[] {
  const drawn = new Set(elements.map((element) => element.id));
  const holders = new Set(
    elements.flatMap((element) => (element.parent && drawn.has(element.parent.id) ? [element.parent.id] : [])),
  );
  const framed = elements.map((element) => {
    const held = element.parent && drawn.has(element.parent.id);
    if (held || !holders.has(element.id)) return element;
    return { ...element, parent: { id: element.id, name: element.name } };
  });
  const members = new Map<string, number>();
  for (const { parent } of framed) {
    if (parent) members.set(parent.id, (members.get(parent.id) ?? 0) + 1);
  }
  const kept = framed.map((element) => {
    // A frame named after a box of the picture says that the box holds what is in it.
    const alone = element.parent && !drawn.has(element.parent.id) && members.get(element.parent.id) === 1;
    return alone && saysNothing(element.parent!.name, element.name) ? { ...element, parent: null } : element;
  });
  const labels = frameLabels(kept);
  return kept.map((element) => {
    const label = element.parent && labels.get(element.parent.id);
    return label ? { ...element, parent: { id: element.parent!.id, name: label } } : element;
  });
}

interface Frame {
  id: string;
  name: string;
  /** The segments of what is around the members: of the holder's qualified name where `ends`, else of what it lies in. */
  path: string[];
  separator: string;
  ends: boolean;
  /** How many of the segments are written. */
  written: number;
}

/** What the frame of [member] lies in, by the member's qualified name, and whether that ends with the frame's own. */
function frame(id: string, name: string, member: GraphElement, holder: GraphElement | undefined): Frame {
  const own = member.qualifiedName ?? member.name;
  let around = holder ? (holder.qualifiedName ?? holder.name) : "";
  if (!holder && own.endsWith(member.name)) around = own.slice(0, -member.name.length).replace(/(::|\/|\.)$/, "");
  const separator = separatorOf(around, "TYPE") ?? ".";
  const segments = around === "" ? [] : around.split(separator);
  const at = segments.lastIndexOf(name);
  const ends = at >= 0;
  return { id, name, path: ends ? segments.slice(0, at + 1) : segments, separator, ends, written: ends ? 2 : 1 };
}

function written({ name, path, separator, ends, written: count }: Frame): string {
  if (path.length === 0) return name;
  const tail = path.slice(-count).join(separator);
  const shortened = count < path.length ? `…${tail}` : tail;
  return ends ? shortened : `${shortened} · ${name}`;
}

/** By frame, the label of those that share a name with another: lengthened until they differ, as far as there is more. */
function frameLabels(elements: readonly GraphElement[]): Map<string, string> {
  const byId = new Map(elements.map((element) => [element.id, element]));
  const frames = new Map<string, Frame>();
  for (const element of elements) {
    const { parent } = element;
    if (parent && !frames.has(parent.id)) {
      const holder = byId.get(parent.id);
      frames.set(parent.id, frame(parent.id, parent.name, element, holder));
    }
  }
  const names = [...frames.values()].map((one) => one.name);
  // Only those that share a name are lengthened; the others keep theirs.
  const shared = [...frames.values()].filter((one) => names.indexOf(one.name) !== names.lastIndexOf(one.name));
  const alike = () => {
    const groups = new Map<string, Frame[]>();
    for (const one of shared) groups.set(written(one), [...(groups.get(written(one)) ?? []), one]);
    return [...groups.values()].filter((group) => group.length > 1);
  };
  for (let grew = true; grew; ) {
    grew = false;
    for (const group of alike()) {
      for (const one of group.filter((member) => member.written < member.path.length)) {
        one.written += 1;
        grew = true;
      }
    }
  }
  return new Map(shared.map((one) => [one.id, written(one)]));
}

/** How far in an element of each category is written: one can be inside another of an earlier level. */
const DEPTH: Record<ElementCategory, number> = {
  MODULE: 0,
  NAMESPACE: 1,
  FILE: 2,
  TYPE: 3,
  EXTENSION: 3,
  CALLABLE: 4,
  VALUE: 4,
};

/**
 * Whether one element of [elements] may be inside another of them. The API names what holds an element only as far as
 * its next coarser level, so that a type is not said to be in a package of the answer: where the levels differ it may be.
 */
export function mayHoldOne(elements: readonly GraphElement[]): boolean {
  const drawn = new Set(elements.map((element) => element.id));
  return (
    elements.some((element) => element.parent && drawn.has(element.parent.id)) ||
    new Set(elements.map((element) => DEPTH[element.category])).size > 1 ||
    // A module may be a part of another.
    elements.filter((element) => element.category === "MODULE").length > 1
  );
}
