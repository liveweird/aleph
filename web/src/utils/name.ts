import type { TFunction } from "i18next";

// The one client rule for the names of users and of repositories. It agrees with the server's
// (server/pkg/aleph/core/names.blood), and name.test.ts repeats that rule's tests: change them together.

export const MAX_REPOSITORY_NAME_LENGTH = 100;

// What can break a line, reorder how text reads or sit in it unseen: the C0 and C1 controls, the
// bidirectional controls, the line and paragraph separators, the soft hyphen, the zero width space, the
// word joiner and the invisible operators, the byte order mark and the tag characters. The zero width
// joiner and non-joiner are left alone, because scripts and emoji need them.
const UNPRINTABLE =
  // eslint-disable-next-line no-control-regex -- matching control characters is the point
  /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b\u200e\u200f\u2028-\u202e\u2060-\u2064\u2066-\u2069\ufeff\u{e0000}-\u{e007f}]/u;

// Something that has a shape of its own.
const VISIBLE = /[^\p{White_Space}\p{Default_Ignorable_Code_Point}]/u;
const WHITE_SPACE = /\p{White_Space}/u;

/** A name as the server stores it: without the white space around it, by Unicode's meaning, which `trim` is not. */
export function trimmedName(value: string): string {
  const characters = [...value];
  let start = 0;
  let end = characters.length;
  while (start < end && WHITE_SPACE.test(characters[start])) start += 1;
  while (end > start && WHITE_SPACE.test(characters[end - 1])) end -= 1;
  return characters.slice(start, end).join("");
}

/** The message for a name the server would refuse, else null. `most` counts characters, not UTF-16 units. */
export function nameError(t: TFunction, value: string, most: number): string | null {
  const name = trimmedName(value);
  const length = [...name].length;
  if (length < 1 || length > most) return t("common.validation.nameLength", { max: most });
  if (UNPRINTABLE.test(name)) return t("common.validation.nameUnprintable");
  return VISIBLE.test(name) ? null : t("common.validation.nameInvisible");
}
