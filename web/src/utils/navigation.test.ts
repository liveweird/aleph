import { describe, expect, test } from "vitest";
import { ACCOUNT_NAV, activeNavPath, NAV_SECTIONS } from "./navigation";

const leaves = [...NAV_SECTIONS.flatMap((section) => section.items), ...ACCOUNT_NAV];

describe("activeNavPath", () => {
  test.each([
    ["/", "/"],
    ["/changelog", "/changelog"],
    ["/changelog/0.1.0", "/changelog"],
    ["/changelogs", null],
    ["/nowhere", null],
  ])("%s marks %s", (pathname, expected) => {
    expect(activeNavPath(pathname, leaves)).toBe(expected);
  });

  test("the longest matching leaf wins", () => {
    const nested = [{ ...ACCOUNT_NAV[0], to: "/a" }, { ...ACCOUNT_NAV[0], to: "/a/b" }];
    expect(activeNavPath("/a/b/c", nested)).toBe("/a/b");
  });
});
