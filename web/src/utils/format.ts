// Numbers as the reader's language writes them.

export function formatCount(value: number, language: string | undefined): string {
  return new Intl.NumberFormat(language).format(value);
}

/** A number that is no count, with one decimal. */
export function formatDecimal(value: number, language: string | undefined): string {
  return new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value);
}

/** `part` of `whole` as a percentage with no more than one decimal; nothing where there is no whole. */
export function formatShare(part: number, whole: number, language: string | undefined): string | undefined {
  if (whole === 0) return undefined;
  return new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 1 }).format(part / whole);
}

const BYTE_UNITS = ["byte", "kilobyte", "megabyte", "gigabyte"] as const;

/** A size in bytes in the largest unit that keeps it at 1 or more, in thousands as the unit names say. */
export function formatBytes(bytes: number, language: string | undefined): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < BYTE_UNITS.length - 1) {
    value /= 1000;
    unit += 1;
  }
  return new Intl.NumberFormat(language, {
    style: "unit",
    unit: BYTE_UNITS[unit],
    unitDisplay: unit === 0 ? "long" : "short",
    maximumFractionDigits: 1,
  }).format(value);
}
