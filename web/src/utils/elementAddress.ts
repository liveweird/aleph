// The one place where the address of an element's page is written and read. What it holds is text from outside: the
// keys are passed on to the server as they are, and the name is only shown.

/** How much of the name in an address is shown, in characters. */
const MAX_NAME_HINT = 200;

/** What finds an element again in another revision: `ElementDetail.key` and `.fileKey`. */
export interface ElementKey {
  key: string;
  fileKey?: string;
}

export type ElementAddress =
  /** The form that lasts: `#key=..&in=..&name=..`. */
  | (ElementKey & { form: "lasting"; name?: string })
  /** The form of a link within Aleph, `?revision=..&id=..`, which the next index makes stale. */
  | { form: "id"; revisionId: number; elementId: number }
  | { form: "malformed" };

/** Where a link within Aleph leads: the page replaces it with the address that lasts. */
export function elementPagePath(repositoryId: number, revisionId: number, elementId: number): string {
  return `/repositories/${repositoryId}/element?revision=${revisionId}&id=${elementId}`;
}

// By characters, so that no half of a surrogate pair is left at the end.
const cut = (name: string) => Array.from(name).slice(0, MAX_NAME_HINT).join("");

/** The fragment of an element's lasting address. A fragment is never sent to a server. */
export function lastingFragment(element: ElementKey & { qualifiedName: string }): string {
  const parts = new URLSearchParams({ key: element.key });
  if (element.fileKey !== undefined) parts.set("in", element.fileKey);
  parts.set("name", cut(element.qualifiedName));
  return `#${parts.toString()}`;
}

/** An element's id is a whole number of 32 bits. */
function numberOf(text: string | null): number | undefined {
  if (text === null || !/^\d{1,10}$/.test(text)) return undefined;
  const value = Number(text);
  return value <= 2_147_483_647 ? value : undefined;
}

/** What the query and the fragment of an address name. A fragment with a key stands before the query. */
export function readElementAddress(search: string, hash: string): ElementAddress {
  const kept = new URLSearchParams(hash.slice(1));
  const key = kept.get("key");
  if (key !== null) {
    const fileKey = kept.get("in") ?? undefined;
    if (key === "" || fileKey === "") return { form: "malformed" };
    const name = kept.get("name");
    return { form: "lasting", key, fileKey, name: name ? cut(name) : undefined };
  }
  const asked = new URLSearchParams(search);
  const revisionId = numberOf(asked.get("revision"));
  const elementId = numberOf(asked.get("id"));
  if (revisionId === undefined || elementId === undefined) return { form: "malformed" };
  return { form: "id", revisionId, elementId };
}

/**
 * What the element list is asked for to find an element by the name in its address. The list searches names and the
 * address holds a qualified name, so it is the last part of that: of a file's path, else of a dotted name. None where
 * there is no name to search, as of a declaration without one, and none where the hint was cut: what is left of its end
 * may be a piece of a folder.
 */
export function searchedName({ key, name }: { key: string; name?: string }): string | undefined {
  if (name === undefined || Array.from(name).length >= MAX_NAME_HINT) return undefined;
  // A file's key starts so (`plugins.md`, "Stable keys"), and its name holds dots.
  const last = name.split(key.startsWith("file:") ? "/" : /[./:]/).at(-1);
  return last === "" || last === "<anonymous>" ? undefined : last;
}
