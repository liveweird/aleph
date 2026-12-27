import { describe, expect, test } from "vitest";
import { ACCOUNT_NAV, activeNavPath, sectionsFor } from "./navigation";

const pathsOf = (admin: boolean) => sectionsFor(admin).flatMap((section) => section.items.map((leaf) => leaf.to));

const leaves = [...sectionsFor(true).flatMap((section) => section.items), ...ACCOUNT_NAV];

describe("sectionsFor", () => {
  test("only an administrator sees the administration leaves", () => {
    expect(pathsOf(false)).toEqual(["/", "/repositories"]);
    expect(pathsOf(true)).toEqual(["/", "/repositories", "/users"]);
  });
});

describe("activeNavPath", () => {
  test.each([
    ["/", "/"],
    ["/changelog", "/changelog"],
    ["/changelog/0.1.0", "/changelog"],
    ["/changelogs", null],
    ["/users/7/edit", "/users"],
    ["/change-password", "/change-password"],
    ["/nowhere", null],
  ])("%s marks %s", (pathname, expected) => {
    expect(activeNavPath(pathname, leaves)).toBe(expected);
  });

  test("the longest matching leaf wins", () => {
    const nested = [{ ...ACCOUNT_NAV[0], to: "/a" }, { ...ACCOUNT_NAV[0], to: "/a/b" }];
    expect(activeNavPath("/a/b/c", nested)).toBe("/a/b");
  });
});
