// The applied query in the fragment of an address: `#query=<percent-encoded>`. A fragment is never sent to a server,
// whose request line a query would not fit.
import { MAX_QUERY_LENGTH } from "./queryCaps";

const PREFIX = "#query=";

/** The query a fragment holds; undefined for one that holds none, does not decode or is too long to be asked. */
export function readQueryFragment(hash: string): string | undefined {
  if (!hash.startsWith(PREFIX)) return undefined;
  let text: string;
  try {
    text = decodeURIComponent(hash.slice(PREFIX.length));
  } catch {
    return undefined;
  }
  return text.trim() === "" || text.length > MAX_QUERY_LENGTH ? undefined : text;
}

export function queryFragment(text: string): string {
  // Half a surrogate pair cannot be encoded at all.
  return `${PREFIX}${encodeURIComponent(text.replace(/\p{Surrogate}/gu, "\uFFFD"))}`;
}
