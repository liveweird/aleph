// @vitest-environment node
// The contract has no list of the words of the query language, so what the editor offers and the caps the web knows are
// held to the document of the language.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import * as caps from "../utils/queryCaps";
import { NEUTRAL_EDGE_TYPES, NEUTRAL_LABELS, PROPERTIES } from "../utils/queryLanguage";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const document = readFileSync(resolve(repoRoot, ".claude/docs/query-language.md"), "utf8");

const between = (from, to) => document.slice(document.indexOf(from) + from.length, document.indexOf(to));
const quoted = (text) => [...text.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
const sorted = (words) => [...words].sort((a, b) => a.localeCompare(b));

describe("the words of the query language in the web", () => {
  it("are the neutral labels and edge types of the document", () => {
    expect(sorted(quoted(between("**Labels:**", "**Edge types:**")))).toEqual(sorted(NEUTRAL_LABELS));
    expect(sorted(quoted(between("**Edge types:**", "Both take any casing")))).toEqual(sorted(NEUTRAL_EDGE_TYPES));
  });

  it("are the properties of the document", () => {
    const rows = between("| Property | Type |", "**Values.**")
      .split("\n")
      .filter((row) => row.startsWith("| `"));
    expect(sorted(rows.flatMap((row) => quoted(row.split("|")[1])))).toEqual(sorted(Object.keys(PROPERTIES)));
  });

  it("come with the caps of the document", () => {
    const table = document.split("## Caps")[1].split("\n");
    const cap = (name) => {
      const row = table.find((line) => line.startsWith(`| ${name} |`));
      return Number(/[\d,]+/.exec(row.split("|")[2])[0].replace(",", ""));
    };
    expect(cap("Query")).toBe(caps.MAX_QUERY_LENGTH);
    expect(cap("String literal, name in backticks")).toBe(caps.MAX_STRING_LENGTH);
    expect(cap("Node patterns, `EXISTS` included")).toBe(caps.MAX_NODE_PATTERNS);
    expect(cap("Variable names")).toBe(caps.MAX_VARIABLES);
    expect(cap("`NOT`, parentheses and `EXISTS` within one another")).toBe(caps.MAX_NESTING);
    expect(cap("Values of an `IN` list")).toBe(caps.MAX_LIST_VALUES);
    expect(cap("Steps of a path")).toBe(caps.MAX_PATH_STEPS);
    expect(table.join("\n")).toContain(`| ${caps.MAX_QUERY_STEPS} |`);
  });
});
