// The caps of the query language that the web has to know (`.claude/docs/query-language.md`, "Caps"). On its own, so
// that reading one does not pull the editor into a page. A test holds them to the document.

/** UTF-16 code units, as a string's `length` counts them. */
export const MAX_QUERY_LENGTH = 2_000;
export const MAX_STRING_LENGTH = 256;
export const MAX_NODE_PATTERNS = 16;
export const MAX_VARIABLES = 16;
export const MAX_NESTING = 32;
export const MAX_LIST_VALUES = 50;
export const MAX_PATH_STEPS = 10;
export const MAX_QUERY_STEPS = 30;
