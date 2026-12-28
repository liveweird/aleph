import { describe, expect, test } from "vitest";
import { commitUrl, fileUrl, hostOf, sourceOf, type Source, type SourceHost } from "./sourceLinks";

const SHA = "0123456789abcdef0123456789abcdef01234567";
const SHA_256 = `${SHA}${SHA.slice(0, 24)}`;
const BASE = "https://git.example.com/team/shop";

const source = (host: SourceHost, url = BASE) => sourceOf({ choice: "SET", url, host }) as Source;

describe("source links", () => {
  test.each<[SourceHost, string, string, string]>([
    ["GITHUB", `blob/${SHA}/src/Cart.kt#L3-L5`, `blob/${SHA}/src/Cart.kt#L3`, `commit/${SHA}`],
    ["GITLAB", `-/blob/${SHA}/src/Cart.kt#L3-5`, `-/blob/${SHA}/src/Cart.kt#L3`, `-/commit/${SHA}`],
    ["BITBUCKET", `src/${SHA}/src/Cart.kt#lines-3:5`, `src/${SHA}/src/Cart.kt#lines-3`, `commits/${SHA}`],
    ["GITEA", `src/commit/${SHA}/src/Cart.kt#L3-L5`, `src/commit/${SHA}/src/Cart.kt#L3`, `commit/${SHA}`],
  ])("writes the pages of %s", (family, lines, line, commit) => {
    const at = source(family);
    expect(fileUrl(at, SHA, "src/Cart.kt", 3, 5)).toBe(`${BASE}/${lines}`);
    expect(fileUrl(at, SHA, "src/Cart.kt", 3)).toBe(`${BASE}/${line}`);
    // Lines that begin and end alike are one line.
    expect(fileUrl(at, SHA, "src/Cart.kt", 3, 3)).toBe(`${BASE}/${line}`);
    expect(commitUrl(at, SHA)).toBe(`${BASE}/${commit}`);
  });

  test("links to the file where there are no lines, or none that could be", () => {
    const at = source("GITHUB");
    const file = `${BASE}/blob/${SHA}/src/Cart.kt`;
    expect(fileUrl(at, SHA, "src/Cart.kt")).toBe(file);
    for (const line of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(fileUrl(at, SHA, "src/Cart.kt", line)).toBe(file);
    }
    // An end that is not after the start is not written.
    expect(fileUrl(at, SHA, "src/Cart.kt", 7, 2)).toBe(`${file}#L7`);
  });

  test("escapes each name of a path, so that none of it is read as anything but the path", () => {
    const at = source("GITHUB");
    expect(fileUrl(at, SHA, "a #1/why?/100%/two words/zażółć/x\\y/%2e%2e/a&b=c.kt")).toBe(
      `${BASE}/blob/${SHA}/a%20%231/why%3F/100%25/two%20words/za%C5%BC%C3%B3%C5%82%C4%87/x%5Cy/%252e%252e/a%26b%3Dc.kt`,
    );
    expect(fileUrl(at, SHA, "javascript:alert(1)")).toBe(`${BASE}/blob/${SHA}/javascript%3Aalert(1)`);
    expect(fileUrl(at, SHA, "a\u202eb\n.kt")).toBe(`${BASE}/blob/${SHA}/a%E2%80%AEb%0A.kt`);
  });

  test.each(["", "/etc/passwd", "a//b", "a/", ".", "a/./b", "../up", "a/../../b", "half\ud800"])(
    "gives no link for the path %j",
    (path) => {
      expect(fileUrl(source("GITHUB"), SHA, path)).toBeUndefined();
    },
  );

  test("takes a full id only, of SHA-1 or SHA-256", () => {
    const at = source("GITHUB");
    expect(commitUrl(at, SHA_256)).toBe(`${BASE}/commit/${SHA_256}`);
    for (const commit of ["", "main", "HEAD", SHA.slice(0, 10), SHA.toUpperCase(), `${SHA}0`, `${SHA}/../x`, `${SHA}?a`]) {
      expect(commitUrl(at, commit)).toBeUndefined();
      expect(fileUrl(at, commit, "src/Cart.kt")).toBeUndefined();
    }
  });

  test("names a repository by its host and its whole path", () => {
    expect(source("GITHUB").repository).toBe("git.example.com/team/shop");
    expect(source("GITLAB", "https://git.example.com/group/sub/shop/").repository).toBe("git.example.com/group/sub/shop");
    expect(source("GITHUB", "https://git.example.com").repository).toBe("git.example.com");
  });

  test.each<[string, string]>([
    ["https://github.com/a/b", "github.com"],
    ["HTTP://Git.Example.com:3000/a", "git.example.com:3000"],
    // What a reader might take for one host, and a browser for another.
    ["https://github.com@evil.example/a/b", "evil.example"],
    ["https://evil.example\\@github.com/a/b", "evil.example"],
    ["https://g\u0456thub.com/a/b", "xn--gthub-n2e.com"],
  ])("reads the host of %j as a browser does: %s", (address, host) => {
    expect(hostOf(address)).toBe(host);
  });

  test.each(["", "github.com/a/b", "https:github.com/a/b", "https://", "javascript:alert(1)", "ssh://git@host/a"])(
    "reads no host of %j",
    (address) => {
      expect(hostOf(address)).toBeUndefined();
    },
  );

  test("keeps the escapes an address was stored with, and its port", () => {
    const at = source("GITEA", "http://git.example.com:3000/a%20team/shop");
    expect(at.repository).toBe("git.example.com:3000/a%20team/shop");
    expect(fileUrl(at, SHA, "a b.kt")).toBe(`http://git.example.com:3000/a%20team/shop/src/commit/${SHA}/a%20b.kt`);
  });

  test.each([
    "javascript:alert(1)",
    "JAVASCRIPT:alert(1)//https://a.example/b",
    "data:text/html,x",
    "file:///etc/passwd",
    "ssh://git@github.com/a/b",
    "//github.com/a/b",
    "https:github.com/a/b",
    "/a/b",
    "",
    "https://",
    "https://user@github.com/a/b",
    "https://user:secret@github.com/a/b",
    "https://github.com/a/b?x=1",
    "https://github.com/a/b?",
    "https://github.com/a/b#x",
    "https://github.com\\@evil.example/a",
    "https://github.com/a b",
    " https://github.com/a/b",
    "https://github.com/a/b\n",
    "https://gïthub.com/a/b",
    "https://git hub.com/a/b",
    "https://[/a/b",
  ])("gives no links for the address %j", (url) => {
    expect(sourceOf({ choice: "SET", url, host: "GITHUB" })).toBeUndefined();
  });

  test("gives no links without an address and a known family, or with links switched off", () => {
    expect(sourceOf({ choice: "DETECTED" })).toBeUndefined();
    expect(sourceOf({ choice: "DETECTED", url: BASE })).toBeUndefined();
    expect(sourceOf({ choice: "DETECTED", host: "GITHUB" })).toBeUndefined();
    expect(sourceOf({ choice: "NONE", url: BASE, host: "GITHUB" })).toBeUndefined();
    expect(sourceOf({ choice: "SET", url: BASE, host: "constructor" as SourceHost })).toBeUndefined();
    expect(sourceOf({ choice: "DETECTED", url: `${BASE}/`, host: "GITHUB" })?.base).toBe(BASE);
  });
});
