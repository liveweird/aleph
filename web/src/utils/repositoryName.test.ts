import { describe, expect, test } from "vitest";
import i18n from "../i18n";
import { repositoryNameError } from "./repositoryName";

const error = (name: string) => repositoryNameError(i18n.t, name);

describe("repositoryNameError", () => {
  test("takes a name of 1 to 100 characters, whatever surrounds it", () => {
    expect(error(" Shop ")).toBeNull();
    expect(error("a".repeat(100))).toBeNull();
    // Characters, not UTF-16 units.
    expect(error("😀".repeat(100))).toBeNull();
    expect(error("   ")).toBe("Name must be 1–100 characters");
    expect(error("a".repeat(101))).toBe("Name must be 1–100 characters");
  });

  test.each(["\u0007", "\u009b", "\u061c", "\u200f", "\u2028", "\u202e", "\u2069"])("refuses %j", (character) => {
    expect(error(`sh${character}op`)).toBe("Name must not hold control or text-direction characters");
  });

  test("refuses a name that draws nothing, and takes one with anything to see", () => {
    expect(error("\u200b\u2060")).toBe("Name needs at least one visible character");
    expect(error("\u3164 \u2800")).toBe("Name needs at least one visible character");
    expect(error("sh\u200bop")).toBeNull();
  });
});
