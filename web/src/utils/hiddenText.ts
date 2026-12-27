// The one rule for text that someone else wrote (a folder, a name in the code): what cannot be seen is written out.

// What draws nothing or passes for a space, so that two names could look alike; and a space that begins
// or ends a name, which cannot be seen either. The capturing group makes `split` keep the matches.
export const INVISIBLE = /(^ | $|[\p{Default_Ignorable_Code_Point}\p{Cc}\p{Cf}\p{Zl}\p{Zp}\u2800]|(?! )\p{Zs})/gu;

/** As the API writes them: `\uXXXX`, and a character above U+FFFF as the two halves of its surrogate pair. */
export function escapeOf(character: string): string {
  return character
    .split("")
    .map((unit) => `\\u${unit.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}`)
    .join("");
}

/** [value] as one string with what cannot be seen written out, for a place that takes text only. */
export function revealHidden(value: string): string {
  return value.replace(INVISIBLE, escapeOf);
}
