import { describe, expect, test } from "vitest";
import { revealHidden } from "./hiddenText";

describe("revealHidden", () => {
  test("writes out what cannot be seen or reorders text", () => {
    expect(revealHidden("a\u202Eb\u200Bc\nd")).toBe("a\\u202Eb\\u200Bc\\u000Ad");
    expect(revealHidden(" x ")).toBe("\\u0020x\\u0020");
    expect(revealHidden("a\u00A0b\u{E0041}")).toBe("a\\u00A0b\\uDB40\\uDC41");
  });

  test("leaves ordinary names alone, in any script", () => {
    expect(revealHidden("fun `has spaces`(x: Zażółć)")).toBe("fun `has spaces`(x: Zażółć)");
  });
});
