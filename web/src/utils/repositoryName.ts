import type { TFunction } from "i18next";

// The contract's limit (openapi/documentation.yaml), mirrored client-side.
export const MAX_REPOSITORY_NAME_LENGTH = 100;

// The characters the server refuses in a name: the C0 and C1 controls, the bidirectional controls, and
// the Unicode line and paragraph separators.
// eslint-disable-next-line no-control-regex -- matching control characters is the point
const UNPRINTABLE = /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/;

// A name with no other character than these draws nothing, and the server refuses it too.
const NOTHING_TO_SEE = /^[\s\p{Default_Ignorable_Code_Point}\p{Cf}\u2800]*$/u;

/** The message for a name the server would refuse, else null. Length counts characters, not UTF-16 units. */
export function repositoryNameError(t: TFunction, value: string): string | null {
  const name = value.trim();
  const length = [...name].length;
  if (length < 1 || length > MAX_REPOSITORY_NAME_LENGTH) return t("repositories.validation.nameLength");
  if (UNPRINTABLE.test(name)) return t("repositories.validation.nameUnprintable");
  return NOTHING_TO_SEE.test(name) ? t("repositories.validation.nameInvisible") : null;
}
