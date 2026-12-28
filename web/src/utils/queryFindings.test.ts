import { afterEach, describe, expect, test } from "vitest";
import i18n from "../i18n";
import type { QueryDiagnostic } from "../api/queries";
import en from "../locales/en/query.json";
import { findingParts } from "./queryFindings";

const finding = (more: Partial<QueryDiagnostic> & Pick<QueryDiagnostic, "code">): QueryDiagnostic => ({
  message: "the server's English",
  line: 1,
  column: 1,
  endLine: 1,
  endColumn: 2,
  ...more,
});

const words = (one: QueryDiagnostic) =>
  findingParts(i18n.t, one, i18n.resolvedLanguage)
    .map((part) => (typeof part === "string" ? part : `[${part.word}]`))
    .join("");

describe("findingParts", () => {
  afterEach(() => i18n.changeLanguage("en"));

  test("words a finding by its feature, keeping the query's words apart, with what may have been meant", () => {
    expect(words(finding({ code: "UNKNOWN_PROPERTY", subject: "fanin", suggestion: "fanIn" }))).toBe(
      "There is no property [fanin]. Did you mean [fanIn]?",
    );
    expect(words(finding({ code: "SYNTAX", feature: "EXPECTED_TOKEN", subject: "RETURN" }))).toBe("Expected [RETURN] here.");
    expect(words(finding({ code: "UNSUPPORTED", feature: "LIMIT" }))).toBe("LIMIT is not supported.");
  });

  test("never lets a word of the query be read as part of the sentence", () => {
    expect(words(finding({ code: "UNKNOWN_LABEL", subject: "{{max}} $t(query.run)" }))).toBe(
      "There is no label [{{max}} $t(query.run)].",
    );
  });

  test("shows an empty word, and the character that cannot be named", () => {
    expect(words(finding({ code: "UNKNOWN_VALUE" }))).toBe("This property never has the value [''].");
    expect(words(finding({ code: "SYNTAX", feature: "ILLEGAL_CHARACTER" }))).toBe(
      "The character [\\u0000] cannot stand here.",
    );
  });

  test("names a cap's number, in the language's way of writing it", async () => {
    const long = finding({ code: "TOO_LONG", feature: "QUERY_TEXT" });
    expect(words(long)).toBe("The query is longer than 2,000 characters.");
    await i18n.changeLanguage("pl");
    expect(words(long)).toMatch(/^Zapytanie przekracza limit znaków \(2\s?000\)\.$/);
  });

  test("has a sentence for every code and every feature, none of them the server's", () => {
    for (const code of Object.keys(en.code) as QueryDiagnostic["code"][]) {
      expect(words(finding({ code }))).not.toMatch(/query\.|server's/);
    }
    for (const feature of Object.keys(en.feature) as NonNullable<QueryDiagnostic["feature"]>[]) {
      expect(words(finding({ code: "SYNTAX", feature, subject: "x" }))).not.toMatch(/query\.|server's|\{\{/);
    }
  });
});
