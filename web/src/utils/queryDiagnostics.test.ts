import { describe, expect, test } from "vitest";
import { toLintDiagnostics } from "./queryDiagnostics";

const at = (line: number, column: number, endLine: number, endColumn: number) => ({
  line,
  column,
  endLine,
  endColumn,
  message: "wrong",
});

describe("toLintDiagnostics", () => {
  test("maps a position to a range of offsets", () => {
    expect(toLintDiagnostics([at(1, 10, 1, 13)], "MATCH (a:srv) RETURN a")).toEqual([
      { from: 9, to: 12, severity: "error", message: "wrong" },
    ]);
  });

  test("counts the lines before, and columns in UTF-16 units", () => {
    const doc = "MATCH (a) // \u{1F980}\nWHERE a.srv = 1";
    const [marked] = toLintDiagnostics([at(2, 9, 2, 12)], doc);
    expect(doc.slice(marked.from, marked.to)).toBe("srv");
  });

  test("stays inside a text that has changed since it was checked", () => {
    expect(toLintDiagnostics([at(4, 30, 5, 1)], "MATCH")).toEqual([
      { from: 5, to: 5, severity: "error", message: "wrong" },
    ]);
  });
});
