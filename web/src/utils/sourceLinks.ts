// The one place where an address in a repository's source control is written. Aleph keeps no source
// code and asks the host for nothing: it only builds the address that a reader may follow. What the
// repository says of itself (its origin remote, its paths) is text from outside, so nothing is an
// address here until it has passed these checks.
import type { ParseKeys } from "i18next";
import type { components } from "../api/schema";

export type SourceHost = components["schemas"]["SourceHost"];
type SourceControl = components["schemas"]["RepositorySourceControl"];

/** Each family of hosting in its own name. */
export const SOURCE_HOST_LABELS = {
  GITHUB: "repositories.source.host.GITHUB",
  GITLAB: "repositories.source.host.GITLAB",
  BITBUCKET: "repositories.source.host.BITBUCKET",
  GITEA: "repositories.source.host.GITEA",
} as const satisfies Record<SourceHost, ParseKeys>;

/** How each family writes the address of a file, of its lines and of a commit. */
const FAMILIES: Record<
  SourceHost,
  { file: string; commit: string; line: (line: number) => string; lines: (from: number, to: number) => string }
> = {
  GITHUB: { file: "blob", commit: "commit", line: (a) => `L${a}`, lines: (a, b) => `L${a}-L${b}` },
  GITLAB: { file: "-/blob", commit: "-/commit", line: (a) => `L${a}`, lines: (a, b) => `L${a}-${b}` },
  BITBUCKET: { file: "src", commit: "commits", line: (a) => `lines-${a}`, lines: (a, b) => `lines-${a}:${b}` },
  GITEA: { file: "src/commit", commit: "commit", line: (a) => `L${a}`, lines: (a, b) => `L${a}-L${b}` },
};

/** Where one repository is shown: an address that passed the checks, and the family that writes its pages. */
export interface Source {
  family: SourceHost;
  /** Without a trailing `/`. Its percent escapes are as they were stored. */
  base: string;
  origin: string;
  /**
   * The repository as a reader is told it: the host, its port and the whole path, so that a repository is not taken for
   * another on the same host.
   */
  repository: string;
}

/**
 * A full SHA-1 or SHA-256, as Git writes it. Anything shorter, or a ref's name, would not name one commit for good.
 */
const COMMIT = /^[0-9a-f]{40}([0-9a-f]{24})?$/;

/** Ported from Toadie's `httpLink`, and held to the form the server stores: no query, fragment or other than ASCII. */
function baseOf(url: string): Omit<Source, "family"> | undefined {
  // The raw text must start so: `new URL` also takes `https:path`, which as an `href` is a link within Aleph.
  if (!/^https?:\/\//i.test(url) || /[^\x21-\x7e]|[?#\\]/.test(url)) return undefined;
  try {
    const { protocol, username, password, host, origin, pathname } = new URL(url);
    if ((protocol !== "http:" && protocol !== "https:") || username !== "" || password !== "" || host === "") {
      return undefined;
    }
    let end = pathname.length;
    while (pathname[end - 1] === "/") end -= 1;
    const path = pathname.slice(0, end);
    return { base: origin + path, origin, repository: host + path };
  } catch {
    return undefined;
  }
}

/** The host a browser takes from a typed address; none while it is not an `http` or `https` address. */
export function hostOf(address: string): string | undefined {
  if (!/^https?:\/\//i.test(address)) return undefined;
  try {
    return new URL(address).host;
  } catch {
    return undefined;
  }
}

/** Where the source of a repository is shown; none without an address, a known family, or with links switched off. */
export function sourceOf(control: SourceControl): Source | undefined {
  const { choice, url, host } = control;
  if (choice === "NONE" || url === undefined || host === undefined || !Object.hasOwn(FAMILIES, host)) return undefined;
  const base = baseOf(url);
  return base && { ...base, family: host };
}

/** The address as the browser reads it, where it is still under the repository's own. */
function within(source: Source, address: string): string | undefined {
  const { href, origin } = new URL(address);
  return origin === source.origin && href.startsWith(`${source.base}/`) ? href : undefined;
}

/**
 * A path with each name escaped. None for a path that would lead elsewhere (`.`, `..`, an empty name) or that holds
 * half of a character, which has no escape.
 */
function escapedPath(path: string): string | undefined {
  const names = path.split("/");
  if (names.some((name) => name === "" || name === "." || name === "..")) return undefined;
  try {
    return names.map(encodeURIComponent).join("/");
  } catch {
    return undefined;
  }
}

const isLine = (line: number | undefined): line is number => line !== undefined && Number.isSafeInteger(line) && line > 0;

/** The page of a file at a commit, at its lines where they are given. */
export function fileUrl(
  source: Source,
  commit: string,
  path: string,
  lineStart?: number,
  lineEnd?: number,
): string | undefined {
  const escaped = escapedPath(path);
  if (!COMMIT.test(commit) || escaped === undefined) return undefined;
  const family = FAMILIES[source.family];
  let anchor = "";
  if (isLine(lineStart)) {
    anchor = isLine(lineEnd) && lineEnd > lineStart ? `#${family.lines(lineStart, lineEnd)}` : `#${family.line(lineStart)}`;
  }
  return within(source, `${source.base}/${family.file}/${commit}/${escaped}${anchor}`);
}

/** The page of a commit. */
export function commitUrl(source: Source, commit: string): string | undefined {
  if (!COMMIT.test(commit)) return undefined;
  return within(source, `${source.base}/${FAMILIES[source.family].commit}/${commit}`);
}
