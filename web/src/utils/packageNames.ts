// Names of packages and folders as a picture writes them.
const separatorOf = (name: string) => ["::", "/", "."].find((one) => name.includes(one));

/** What each of [names] is called without what all of them begin with; one that is nothing but that keeps its name. */
export function withoutCommonStart(names: readonly string[]): (name: string) => string {
  const separator = names.map(separatorOf).find((one) => one !== undefined);
  if (separator === undefined) return (name) => name;
  let common = 0;
  if (names.length > 1) {
    const [first, ...rest] = names.map((name) => name.split(separator));
    const at = first.findIndex((segment, index) => rest.some((other) => other[index] !== segment));
    common = at === -1 ? first.length : at;
  }
  return (name) => name.split(separator).slice(common).join(separator) || name;
}
