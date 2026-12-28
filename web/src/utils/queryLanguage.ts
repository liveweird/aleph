// The words of the query language (`.claude/docs/query-language.md`) and its CodeMirror 6 tokenizer. It only colours:
// the server is the one reader of a query, and `checkQuery` says what is wrong with one. It never throws.
import type { StreamParser, StringStream } from "@codemirror/language";
import { tags, type Tag } from "@lezer/highlight";
import type { ElementDetail, ElementOrigin } from "../api/elements";
import type { Certainty, DependencyCategory, ElementCategory } from "./graphModel";

export const CLAUSE_KEYWORDS = ["MATCH", "WHERE", "RETURN"] as const;
const OTHER_KEYWORDS = ["DISTINCT", "AND", "OR", "NOT", "IN", "CONTAINS", "STARTS", "ENDS", "WITH", "IS", "EXISTS"];
const LITERAL_KEYWORDS = ["NULL", "TRUE", "FALSE"];

const KEYWORDS = new Set<string>([...CLAUSE_KEYWORDS, ...OTHER_KEYWORDS]);
const LITERALS = new Set(LITERAL_KEYWORDS);

// The words below are typed from the contract's enums, so that a new one of those is a type error here.
const words = <T extends string>(all: Record<T, string | true>) => Object.keys(all) as T[];
const lower = <T extends string>(all: Record<T, true>) => words(all).map((word) => word.toLowerCase());

const CATEGORY_WORDS = lower<ElementCategory>({
  MODULE: true,
  NAMESPACE: true,
  FILE: true,
  TYPE: true,
  EXTENSION: true,
  CALLABLE: true,
  VALUE: true,
});

const CATEGORY_EDGES: Record<DependencyCategory, string> = {
  IMPORT: "imports",
  INHERITANCE: "inherits",
  REALIZATION: "implements",
  EXTENSION: "extension_of",
  TYPE_USE: "uses_type",
  CALL: "calls",
  ACCESS: "accesses",
  ANNOTATION: "annotated_with",
  WIRING: "wired_to",
};

/** The labels that are no kind of a plugin, and the edge types likewise. */
export const NEUTRAL_LABELS: readonly string[] = CATEGORY_WORDS;
export const NEUTRAL_EDGE_TYPES: readonly string[] = ["depends", "contains", ...Object.values(CATEGORY_EDGES)];

export type PropertyType = "text" | "word" | "boolean" | "number";

/** Every property, written exactly. The contract has no list of them; a test holds this one to the document. */
export const PROPERTIES = {
  name: "text",
  qualifiedName: "text",
  path: "text",
  kind: "word",
  category: "word",
  origin: "word",
  visibility: "word",
  abstractness: "word",
  external: "boolean",
  test: "boolean",
  static: "boolean",
  mutable: "boolean",
  size: "number",
  lines: "number",
  depIn: "number",
  depOut: "number",
  unresolved: "number",
  cognitive: "number",
  fanIn: "number",
  fanOut: "number",
  changes: "number",
  reaching: "number",
  recentChanges: "number",
  recentReaching: "number",
  hotspot: "number",
} satisfies Record<string, PropertyType>;

/** The words of the properties that take one of a set; `kind` takes the kinds of the plugins. */
export const VALUE_WORDS: Record<"category" | "origin" | "visibility" | "abstractness", readonly string[]> = {
  category: CATEGORY_WORDS,
  origin: lower<ElementOrigin>({ WRITTEN: true, GENERATED: true, SYNTHESIZED: true }),
  visibility: lower<NonNullable<ElementDetail["visibility"]>>({
    PUBLIC: true,
    MODULE: true,
    NAMESPACE: true,
    SUBTYPES: true,
    PRIVATE: true,
  }),
  abstractness: lower<NonNullable<ElementDetail["abstractness"]>>({ ABSTRACT: true, OPEN: true, FINAL: true }),
};

export const CERTAINTY_WORDS: readonly string[] = [
  ...lower<Certainty>({ EXACT: true, CONTAINER: true, CANDIDATE: true }),
  "any",
];

/** A string literal with `\` and `'` escaped. */
export function stringLiteral(value: string): string {
  return `'${value.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
}

/** What `token` returns, and the highlight tag each stands for. */
const TOKEN_TABLE: Record<string, Tag> = {
  keyword: tags.keyword,
  atom: tags.atom,
  variableName: tags.variableName,
  string: tags.string,
  number: tags.number,
  comment: tags.comment,
  operator: tags.operator,
  punctuation: tags.punctuation,
  invalid: tags.invalid,
};

export type CypherStreamState = { blockComment: boolean };

const STRING_SINGLE_RE = /^'(?:[^'\\]|\\.)*'/;
const STRING_DOUBLE_RE = /^"(?:[^"\\]|\\.)*"/;
const BACKTICK_RE = /^`(?:[^`]|``)*`/;
const NUMBER_RE = /^-?\d+(?:\.\d+)?/;
const IDENT_RE = /^[A-Za-z_]\w*/;
const BLOCK_COMMENT_END_RE = /^[\s\S]*?\*\//;
const TWO_CHAR_OPERATORS = ["<=", ">=", "<>", "!=", ".."];
const ONE_CHAR_OPERATORS = new Set(["=", "<", ">", "-"]);
const PUNCTUATION = new Set(["(", ")", "[", "]", "{", "}", ",", ":", ".", "|", "*"]);

function token(stream: StringStream, state: CypherStreamState): string | null {
  if (state.blockComment) {
    if (stream.match(BLOCK_COMMENT_END_RE)) state.blockComment = false;
    else stream.skipToEnd();
    return "comment";
  }
  if (stream.eatSpace()) return null;
  if (stream.match("//")) {
    stream.skipToEnd();
    return "comment";
  }
  if (stream.match("/*")) {
    if (!stream.match(BLOCK_COMMENT_END_RE)) {
      state.blockComment = true;
      stream.skipToEnd();
    }
    return "comment";
  }
  if (stream.match(STRING_SINGLE_RE) || stream.match(STRING_DOUBLE_RE)) return "string";
  if (stream.match(/^['"]/)) {
    // A string that is not closed: the rest of the line is marked, not read again.
    stream.skipToEnd();
    return "invalid";
  }
  if (stream.match(BACKTICK_RE)) return "variableName";
  if (stream.match(NUMBER_RE)) return "number";
  if (TWO_CHAR_OPERATORS.some((operator) => stream.match(operator))) return "operator";
  if (stream.match(IDENT_RE)) {
    const word = stream.current().toUpperCase();
    if (LITERALS.has(word)) return "atom";
    return KEYWORDS.has(word) ? "keyword" : "variableName";
  }
  const character = stream.next();
  if (character == null) return null;
  if (ONE_CHAR_OPERATORS.has(character)) return "operator";
  return PUNCTUATION.has(character) ? "punctuation" : "invalid";
}

/** The `StreamParser` behind `StreamLanguage.define`. */
export const cypherStream: StreamParser<CypherStreamState> = {
  name: "alephQuery",
  startState: () => ({ blockComment: false }),
  copyState: (state) => ({ ...state }),
  token,
  tokenTable: TOKEN_TABLE,
};

/**
 * Whether a query names candidates among the certainties it follows. Read off the text, so that its picture is asked for
 * once, with the right filters, and does not wait for the check.
 */
export const asksForCandidates = (query: string) => /\bcertainty\s*:\s*(["'])(candidate|any)\1/i.test(query);
