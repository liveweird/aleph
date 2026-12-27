import { describe, expect, test } from "vitest";
import i18n from "../i18n";
import { nameError, trimmedName } from "./name";

// The cases of server/pkg/aleph/core/names_tests.blood, on both sides of each border.

const error = (name: string, most = 100) => nameError(i18n.t, name, most);

describe("nameError", () => {
  test.each([
    "\u0000", "\u0009", "\n", "\u001f", "\u007f", "\u0085", "\u009f", "\u00ad", "\u061c", "\u200b", "\u200e", "\u200f",
    "\u2028", "\u202a", "\u202e", "\u2060", "\u2064", "\u2066", "\u2069", "\ufeff", "\u{e0000}", "\u{e0041}", "\u{e007f}",
  ])("a control, bidirectional or invisible character cannot stand in a name: %j", (bad) => {
    expect(error(`a${bad}b`)).toBe("Name must not hold characters that cannot be seen or that reorder text");
  });

  test.each([
    " ", "~", "\u00a0", "\u00ac", "\u00ae", "\u200a", "\u200c", "\u200d", "\u2010", "\u202f", "\u2065", "\u206a",
    "\ufefe", "\u{e0080}",
  ])("joiners and the neighbours of the refused characters can stand in a name: %j", (good) => {
    expect(error(`a${good}b`)).toBeNull();
  });

  // An emoji of several people is joined by U+200D.
  test.each(["\u{1f469}\u200d\u{1f4bb}", "\u0915\u094d\u200c\u0937", "Łucja", ".", "a"])("takes %j", (name) => {
    expect(error(name)).toBeNull();
  });

  test.each([
    "", " ", "\u00a0\u3000", "\u200d", "\u200c \u200d", "\u034f", "\u115f", "\u1160", "\u17b4", "\u180e", "\u2065",
    "\u206f", "\u3164", "\ufe0f", "\uffa0", "\ufff0", "\u{1bca0}", "\u{1d173}", "\u{e0100}",
  ])("a name needs something to see: %j", (blank) => {
    expect(error(blank)).not.toBeNull();
  });

  test("says which rule a name with nothing to see breaks", () => {
    expect(error("\u00a0\u3000")).toBe("Name must be 1–100 characters");
    expect(error("\u200d")).toBe("Name needs at least one visible character");
  });

  test("counts characters after trimming, not UTF-16 units", () => {
    expect(error(` ${"a".repeat(100)} `)).toBeNull();
    expect(error("😀".repeat(100))).toBeNull();
    expect(error("a".repeat(101))).toBe("Name must be 1–100 characters");
    expect(error("a".repeat(51), 50)).toBe("Name must be 1–50 characters");
  });
});

describe("trimmedName", () => {
  test("removes the white space around a name as the server does", () => {
    expect(trimmedName("\t \u0085\u00a0a  b\u3000\n")).toBe("a  b");
    // Not white space to Unicode, so it stays and is refused, although `trim` would take it.
    expect(trimmedName("\ufeffa")).toBe("\ufeffa");
    expect(trimmedName("   ")).toBe("");
  });
});
