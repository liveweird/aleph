// What the editor offers at the cursor: a pure function of the text before it and of the plugins' kinds. It reads the
// text by its end and its brackets, not by the grammar; where it cannot tell, it offers nothing.
import type { Completion } from "@codemirror/autocomplete";
import { revealHidden } from "./hiddenText";
import {
  CERTAINTY_WORDS,
  CLAUSE_KEYWORDS,
  NEUTRAL_EDGE_TYPES,
  NEUTRAL_LABELS,
  PROPERTIES,
  stringLiteral,
  VALUE_WORDS,
} from "./queryLanguage";

type Kind = { kind: string; label: string };

/** The kinds the plugins declare, as `listKinds` gives them. */
export interface QueryVocabulary {
  elementKinds: readonly Kind[];
  dependencyKinds: readonly Kind[];
}

export type QueryCompletionResult = { from: number; options: Completion[] };

const NAME_PART_RE = /^[\w.]*$/;
const PROPERTY_NAMES = Object.keys(PROPERTIES);

const named = (names: readonly string[], partial: string): Completion[] =>
  names.filter((name) => name.toLowerCase().startsWith(partial.toLowerCase())).map((label) => ({ label }));

/** The neutral words, then the plugins' kinds with their words beside them. */
function typeOptions(
  neutral: readonly string[],
  kinds: readonly Kind[],
  partial: string,
): Completion[] {
  const start = partial.toLowerCase();
  const declared = kinds
    .filter((one) => one.kind.toLowerCase().startsWith(start))
    .map((one) => ({ label: one.kind, detail: revealHidden(one.label) }));
  return [...named(neutral, partial), ...declared];
}

type Bracket = { type: "(" | "[" | "{"; index: number };

/**
 * The brackets that are open at the end of [text], the innermost last, and whether it ends inside a string or a name.
 * What is inside one of those is text.
 */
function read(text: string): { open: Bracket[]; quoted: boolean } {
  const stack: Bracket[] = [];
  let quote: string | null = null;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quote !== null) {
      if (character === "\\" && quote !== "`") index += 1;
      else if (character === quote) quote = null;
      continue;
    }
    if (character === "'" || character === '"' || character === "`") quote = character;
    else if (character === "(" || character === "[" || character === "{") stack.push({ type: character, index });
    else if (character === ")" || character === "]" || character === "}") stack.pop();
  }
  return { open: stack, quoted: quote !== null };
}

/** The pattern whose property map the cursor is in; a brace after EXISTS opens a block, not a map. */
function mapOf(text: string): { pattern: "(" | "["; entry: string } | undefined {
  const [outer, inner] = read(text).open.slice(-2);
  if (!inner || inner.type !== "{" || outer.type === "{") return undefined;
  const written = text.slice(inner.index + 1);
  return { pattern: outer.type, entry: written.slice(written.lastIndexOf(",") + 1).trimStart() };
}

/** What a property of that name takes, written as a query writes it. */
function valueOptions(property: string, vocabulary: QueryVocabulary): Completion[] {
  if (property === "certainty") return CERTAINTY_WORDS.map((word) => ({ label: stringLiteral(word) }));
  if (property === "kind") {
    return vocabulary.elementKinds.map((one) => ({ label: stringLiteral(one.kind), detail: revealHidden(one.label) }));
  }
  if (property in VALUE_WORDS) {
    return VALUE_WORDS[property as keyof typeof VALUE_WORDS].map((word) => ({ label: stringLiteral(word) }));
  }
  return PROPERTIES[property as keyof typeof PROPERTIES] === "boolean" ? [{ label: "true" }, { label: "false" }] : [];
}

/** The characters at the end of [text] that are each like [one]. Scanned from the end, so a long text costs no more. */
function trailing(text: string, one: RegExp): string {
  let start = text.length;
  while (start > 0 && one.test(text[start - 1])) start -= 1;
  return text.slice(start);
}

/** The string or word begun at the end of [text], which a value offered would replace. */
function begun(text: string): string {
  const inside = trailing(text, /[\w.]/);
  // A quote before it opens a string, unless it closes one: then no value is begun.
  return text.at(-inside.length - 1) === "'" ? `'${inside}` : trailing(text, /[A-Za-z]/);
}

/** `v.property` before `=`, `<>`, `!=`, or `IN [` with the values it has by now: the property. */
function compared(text: string): string | undefined {
  let rest = text;
  const operator = ["<>", "!=", "="].find((one) => rest.endsWith(one));
  if (operator) {
    rest = rest.slice(0, -operator.length);
  } else {
    const open = rest.lastIndexOf("[");
    const listed = rest.slice(open + 1).split(",");
    if (open === -1 || !listed.every((value) => /^(?:'[\w.]*')?$/.test(value.trim()))) return undefined;
    rest = rest.slice(0, open).trimEnd();
    if (!/\bIN$/i.test(rest)) return undefined;
    rest = rest.slice(0, -2);
  }
  rest = rest.trimEnd();
  const property = trailing(rest, /\w/);
  return property && rest.at(-property.length - 1) === "." ? property : undefined;
}

/** After `v.property =`, `IN [` or `name:` in a map: the values of the property. */
function values(text: string, vocabulary: QueryVocabulary): QueryCompletionResult | null {
  const partial = begun(text);
  const before = text.slice(0, text.length - partial.length).trimEnd();
  const map = mapOf(before);
  const property = map ? /^(\w+)\s*:$/.exec(map.entry)?.[1] : compared(before);
  if (!property) return null;
  const options = valueOptions(property, vocabulary);
  return options.length === 0 ? null : { from: text.length - partial.length, options };
}

/** In a map, the name of a property: in an edge only `certainty`. */
function mapKeys(text: string): QueryCompletionResult | null {
  const map = mapOf(text);
  if (!map || !/^\w*$/.test(map.entry)) return null;
  const names = map.pattern === "[" ? ["certainty"] : PROPERTY_NAMES;
  return { from: text.length - map.entry.length, options: named(names, map.entry) };
}

/** After `(v:`, `[:` or `|`: a label or an edge type. A kind has a dot, so this comes before the properties. */
function types(text: string, vocabulary: QueryVocabulary): QueryCompletionResult | null {
  const bracket = read(text).open.at(-1);
  if (!bracket || bracket.type === "{") return null;
  const inner = text.slice(bracket.index + 1);
  const separator = Math.max(inner.lastIndexOf(":"), inner.lastIndexOf("|"));
  // A grouping parenthesis holds conditions, and a label follows only a variable or nothing.
  if (separator === -1 || !/^\w*$/.test(inner.slice(0, inner.indexOf(":")).trim())) return null;
  const partial = inner.slice(separator + 1);
  if (!NAME_PART_RE.test(partial)) return null;
  const options =
    bracket.type === "("
      ? typeOptions(NEUTRAL_LABELS, vocabulary.elementKinds, partial)
      : typeOptions(NEUTRAL_EDGE_TYPES, vocabulary.dependencyKinds, partial);
  return { from: text.length - partial.length, options };
}

/** After `v.`: the properties, which are the same for every label. */
function properties(text: string): QueryCompletionResult | null {
  const partial = trailing(text, /\w/);
  const before = text.slice(0, text.length - partial.length);
  if (!before.endsWith(".")) return null;
  const variable = trailing(before.slice(0, -1), /[\w.]/);
  if (!/^[A-Za-z_]\w*$/.test(variable)) return null;
  return { from: text.length - partial.length, options: named(PROPERTY_NAMES, partial) };
}

/** At the start, or after a pattern or a block: the next clause. Unasked, only once a letter is typed. */
function clauses(text: string, explicit: boolean): QueryCompletionResult | null {
  const word = trailing(text, /[A-Za-z]/);
  if (word === "" && !explicit) return null;
  const before = text.slice(0, text.length - word.length).trimEnd();
  if (before !== "" && !before.endsWith(")") && !before.endsWith("}")) return null;
  const options = named(CLAUSE_KEYWORDS, word);
  return options.length === 0 ? null : { from: text.length - word.length, options };
}

/** The completion source: [text] is everything before the cursor, [explicit] whether it was asked for. */
export function queryCompletions(
  text: string,
  vocabulary: QueryVocabulary,
  explicit = false,
): QueryCompletionResult | null {
  const value = values(text, vocabulary);
  // Inside a string or a name only a value stands.
  if (value || read(text).quoted) return value;
  return mapKeys(text) ?? types(text, vocabulary) ?? properties(text) ?? clauses(text, explicit);
}
