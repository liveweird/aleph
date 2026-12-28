// What is wrong with a query, worded here from a finding's `code` and `feature`: the server's `message` is English and
// is never shown. A word of the query stays apart from the sentence, so that the place that shows it can do so safely.
import type { ParseKeys, TFunction } from "i18next";
import type { QueryDiagnostic } from "../api/queries";
import { formatCount } from "./format";
import {
  MAX_LIST_VALUES,
  MAX_NESTING,
  MAX_NODE_PATTERNS,
  MAX_PATH_STEPS,
  MAX_QUERY_LENGTH,
  MAX_QUERY_STEPS,
  MAX_STRING_LENGTH,
  MAX_VARIABLES,
} from "./queryCaps";

type Code = QueryDiagnostic["code"];
type Feature = NonNullable<QueryDiagnostic["feature"]>;

/** Where a finding has no feature. */
const CODE_WORDS: Record<Code, ParseKeys> = {
  SYNTAX: "query.code.SYNTAX",
  UNSUPPORTED: "query.code.UNSUPPORTED",
  TOO_LONG: "query.code.TOO_LONG",
  TOO_MANY: "query.code.TOO_MANY",
  BAD_RANGE: "query.code.BAD_RANGE",
  UNKNOWN_LABEL: "query.code.UNKNOWN_LABEL",
  UNKNOWN_EDGE_TYPE: "query.code.UNKNOWN_EDGE_TYPE",
  UNKNOWN_PROPERTY: "query.code.UNKNOWN_PROPERTY",
  UNKNOWN_CERTAINTY: "query.code.UNKNOWN_CERTAINTY",
  UNKNOWN_VARIABLE: "query.code.UNKNOWN_VARIABLE",
  UNKNOWN_VALUE: "query.code.UNKNOWN_VALUE",
  DUPLICATE_VARIABLE: "query.code.DUPLICATE_VARIABLE",
  WRONG_TYPE: "query.code.WRONG_TYPE",
  NOTHING_RETURNED: "query.code.NOTHING_RETURNED",
};

const FEATURE_WORDS: Record<Feature, ParseKeys> = {
  EXPECTED_TOKEN: "query.feature.EXPECTED_TOKEN",
  EXPECTED_VARIABLE: "query.feature.EXPECTED_VARIABLE",
  EXPECTED_NAME: "query.feature.EXPECTED_NAME",
  EXPECTED_PROPERTY: "query.feature.EXPECTED_PROPERTY",
  EXPECTED_VALUE: "query.feature.EXPECTED_VALUE",
  EXPECTED_STRING: "query.feature.EXPECTED_STRING",
  EXPECTED_END: "query.feature.EXPECTED_END",
  RESERVED_VARIABLE: "query.feature.RESERVED_VARIABLE",
  BROKEN_ARROW: "query.feature.BROKEN_ARROW",
  UNCLOSED_STRING: "query.feature.UNCLOSED_STRING",
  UNCLOSED_NAME: "query.feature.UNCLOSED_NAME",
  UNCLOSED_COMMENT: "query.feature.UNCLOSED_COMMENT",
  ILLEGAL_CHARACTER: "query.feature.ILLEGAL_CHARACTER",
  BAD_ESCAPE: "query.feature.BAD_ESCAPE",
  NUMBER_OUT_OF_RANGE: "query.feature.NUMBER_OUT_OF_RANGE",
  WRITE: "query.feature.WRITE",
  CALL: "query.feature.CALL",
  WITH: "query.feature.WITH",
  UNWIND: "query.feature.UNWIND",
  UNION: "query.feature.UNION",
  ORDER_BY: "query.feature.ORDER_BY",
  SKIP: "query.feature.SKIP",
  LIMIT: "query.feature.LIMIT",
  OPTIONAL_MATCH: "query.feature.OPTIONAL_MATCH",
  CASE: "query.feature.CASE",
  XOR: "query.feature.XOR",
  PARAMETER: "query.feature.PARAMETER",
  FUNCTION: "query.feature.FUNCTION",
  PATH_VARIABLE: "query.feature.PATH_VARIABLE",
  EDGE_VARIABLE: "query.feature.EDGE_VARIABLE",
  UNDIRECTED_EDGE: "query.feature.UNDIRECTED_EDGE",
  PROJECTION: "query.feature.PROJECTION",
  REGEX: "query.feature.REGEX",
  NESTED_EXISTS: "query.feature.NESTED_EXISTS",
  EXISTS_MATCH: "query.feature.EXISTS_MATCH",
  PATTERN_PREDICATE: "query.feature.PATTERN_PREDICATE",
  SEVERAL_LABELS: "query.feature.SEVERAL_LABELS",
  NODE_WHERE: "query.feature.NODE_WHERE",
  EDGE_PROPERTY: "query.feature.EDGE_PROPERTY",
  PATH_IN_EXISTS: "query.feature.PATH_IN_EXISTS",
  CONSTANT_CONDITION: "query.feature.CONSTANT_CONDITION",
  LOWER_BOUND: "query.feature.LOWER_BOUND",
  CONTAINS_BOUNDS: "query.feature.CONTAINS_BOUNDS",
  CONTAINS_MIXED: "query.feature.CONTAINS_MIXED",
  CONTAINS_CERTAINTY: "query.feature.CONTAINS_CERTAINTY",
  PATH_ENDS: "query.feature.PATH_ENDS",
  DISCONNECTED: "query.feature.DISCONNECTED",
  EXISTS_START: "query.feature.EXISTS_START",
  QUERY_TEXT: "query.feature.QUERY_TEXT",
  STRING_LITERAL: "query.feature.STRING_LITERAL",
  QUOTED_NAME: "query.feature.QUOTED_NAME",
  NODE_PATTERNS: "query.feature.NODE_PATTERNS",
  VARIABLES: "query.feature.VARIABLES",
  NESTING: "query.feature.NESTING",
  LIST_VALUES: "query.feature.LIST_VALUES",
  PATH_STEPS: "query.feature.PATH_STEPS",
  QUERY_STEPS: "query.feature.QUERY_STEPS",
  BOUND_IN_EXISTS: "query.feature.BOUND_IN_EXISTS",
  TEXT_PROPERTY: "query.feature.TEXT_PROPERTY",
  NUMBER_PROPERTY: "query.feature.NUMBER_PROPERTY",
  BOOLEAN_PROPERTY: "query.feature.BOOLEAN_PROPERTY",
};

/** The number a cap's sentence names. */
const CAPS: Partial<Record<Feature, number>> = {
  QUERY_TEXT: MAX_QUERY_LENGTH,
  STRING_LITERAL: MAX_STRING_LENGTH,
  QUOTED_NAME: MAX_STRING_LENGTH,
  NODE_PATTERNS: MAX_NODE_PATTERNS,
  VARIABLES: MAX_VARIABLES,
  NESTING: MAX_NESTING,
  LIST_VALUES: MAX_LIST_VALUES,
  PATH_STEPS: MAX_PATH_STEPS,
  QUERY_STEPS: MAX_QUERY_STEPS,
};

/** A sentence in parts: words of ours, and words of the query. */
export type FindingPart = string | { word: string };

// Stands where the query's word goes, so that the word itself never passes through the translation.
const MARK = "\u0000";

const around = (sentence: string, word: string): FindingPart[] =>
  sentence.split(MARK).flatMap((part, index) => (index === 0 ? [part] : [{ word }, part]));

export function findingParts(t: TFunction, finding: QueryDiagnostic, language: string | undefined): FindingPart[] {
  const { code, feature, subject, suggestion } = finding;
  const key = feature ? FEATURE_WORDS[feature] : CODE_WORDS[code];
  const cap = feature && CAPS[feature];
  const sentence = t(key, { subject: MARK, max: cap === undefined ? "" : formatCount(cap, language) });
  // No subject is an empty one, such as `kind = ''`; an empty character is the one of code 0, which the server cannot name.
  const about = subject ?? (feature === "ILLEGAL_CHARACTER" ? "\\u0000" : "''");
  const meant = suggestion ? [" ", ...around(t("query.didYouMean", { name: MARK }), suggestion)] : [];
  return [...around(sentence, about), ...meant];
}
