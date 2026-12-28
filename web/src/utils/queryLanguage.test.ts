import { describe, expect, test } from "vitest";
import { StringStream } from "@codemirror/language";
import { asksForCandidates, cypherStream, stringLiteral, type CypherStreamState } from "./queryLanguage";

/** One line through the real `StreamParser`, as `[text, tag]` per token that has a tag. */
function tokens(line: string, state: CypherStreamState = { blockComment: false }) {
  const stream = new StringStream(line, 2, 2);
  const out: [string, string][] = [];
  while (!stream.eol()) {
    stream.start = stream.pos;
    const tag = cypherStream.token(stream, state);
    if (stream.pos === stream.start) break; // a bug would loop for ever
    if (tag) out.push([stream.current(), tag]);
  }
  return out;
}

describe("cypherStream", () => {
  test("knows the keywords and the literals in any casing, and names apart from them", () => {
    expect(tokens("match Where RETURN distinct not exists").every(([, tag]) => tag === "keyword")).toBe(true);
    expect(tokens("true FALSE Null").map(([, tag]) => tag)).toEqual(["atom", "atom", "atom"]);
    expect(tokens("service `a``b`").map(([, tag]) => tag)).toEqual(["variableName", "variableName"]);
  });

  test("reads strings with escapes, numbers, operators and punctuation", () => {
    expect(tokens(`'it\\'s' "a\\"b" 1 2.5 -3`).map(([, tag]) => tag)).toEqual([
      "string",
      "string",
      "number",
      "number",
      "number",
    ]);
    expect(tokens("<= >= <> != .. = < > -").every(([, tag]) => tag === "operator")).toBe(true);
    expect(tokens("()[]{},:.|*").every(([, tag]) => tag === "punctuation")).toBe(true);
  });

  test("marks what is no word of the language", () => {
    expect(tokens("'oops")).toEqual([["'oops", "invalid"]]);
    expect(tokens("$x")[0]).toEqual(["$", "invalid"]);
  });

  test("reads comments, one of them over lines", () => {
    expect(tokens("a // b c")[1]).toEqual(["// b c", "comment"]);
    expect(tokens("/* c */ a")[0]).toEqual(["/* c */", "comment"]);
    const state = cypherStream.startState!(2);
    expect(tokens("/* start", state)).toEqual([["/* start", "comment"]]);
    expect(cypherStream.copyState!(state)).toEqual({ blockComment: true });
    expect(tokens("still going", state)).toEqual([["still going", "comment"]]);
    expect(tokens("end */ x", state)).toEqual([
      ["end */", "comment"],
      ["x", "variableName"],
    ]);
    expect(state.blockComment).toBe(false);
  });

  test("escapes a string literal", () => {
    expect(stringLiteral("a'b\\c")).toBe("'a\\'b\\\\c'");
  });
});

describe("asksForCandidates", () => {
  test.each([
    ["(a)-[:calls {certainty: 'any'}]->(b)", true],
    ['(a)-[:calls*1..3 { CERTAINTY : "Candidate" }]->(b)', true],
    ["(a)-[:calls {certainty: 'exact'}]->(b)", false],
    ["(a {name: 'candidate'})-[:calls]->(b)", false],
  ])("%s", (pattern, asks) => expect(asksForCandidates(`MATCH ${pattern} RETURN a`)).toBe(asks));
});
