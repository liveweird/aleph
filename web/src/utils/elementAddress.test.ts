import { describe, expect, test } from "vitest";
import { elementPagePath, lastingFragment, readElementAddress, searchedName } from "./elementAddress";

const element = { key: "type:Book|callable:price()", fileKey: "file:a/B c#.kt", qualifiedName: "shop.core.Book.price" };

describe("the address of an element", () => {
  test("is written in the form that lasts and read back whole", () => {
    const fragment = lastingFragment(element);
    expect(fragment).toMatch(/^#key=type%3ABook%7Ccallable%3Aprice%28%29&in=file%3Aa%2FB\+c%23\.kt&name=/);
    expect(readElementAddress("", fragment)).toEqual({
      form: "lasting",
      key: element.key,
      fileKey: element.fileKey,
      name: element.qualifiedName,
    });
  });

  test("has no `in` where the element is written in no file, never the file's own key", () => {
    const fragment = lastingFragment({ key: "file:a/B.kt", qualifiedName: "a/B.kt" });
    expect(new URLSearchParams(fragment.slice(1)).has("in")).toBe(false);
    expect(readElementAddress("", fragment)).toEqual({ form: "lasting", key: "file:a/B.kt", name: "a/B.kt" });
  });

  test("keeps every character a key can hold", () => {
    const key = "value:a&b=c%d+e #f?g/h ż 𝄞 \u202E";
    expect(readElementAddress("", lastingFragment({ key, qualifiedName: key }))).toMatchObject({ key, name: key });
  });

  test("cuts the name to 200 characters, when written and when read, and never a character in half", () => {
    const long = `${"a".repeat(199)}𝄞tail`;
    const cut = `${"a".repeat(199)}𝄞`;
    expect(new URLSearchParams(lastingFragment({ key: "k", qualifiedName: long }).slice(1)).get("name")).toBe(cut);
    expect(readElementAddress("", `#${new URLSearchParams({ key: "k", name: long })}`)).toMatchObject({ name: cut });
  });

  test("has the form of a link within Aleph, by revision and id", () => {
    expect(elementPagePath(3, 5, 7)).toBe("/repositories/3/element?revision=5&id=7");
    expect(readElementAddress("?revision=5&id=7", "")).toEqual({ form: "id", revisionId: 5, elementId: 7 });
    // The fragment is not about the element: it says nothing.
    expect(readElementAddress("?revision=5&id=0", "#main-content")).toEqual({ form: "id", revisionId: 5, elementId: 0 });
  });

  test("a key in the fragment stands before the query", () => {
    expect(readElementAddress("?revision=5&id=7", "#key=k")).toEqual({ form: "lasting", key: "k" });
  });

  test.each([
    ["", ""],
    ["", "#key="],
    ["", "#key=k&in="],
    ["", "#name=Cart"],
    ["?revision=5", ""],
    ["?id=7", ""],
    ["?revision=x&id=7", ""],
    ["?revision=5&id=-1", ""],
    ["?revision=5&id=1.5", ""],
    ["?revision=5&id=1e3", ""],
    ["?revision=5&id=2147483648", ""],
  ])("names nothing as %j %j", (search, hash) => {
    expect(readElementAddress(search, hash)).toEqual({ form: "malformed" });
  });

  test.each([
    [{ key: "type:Book|callable:price()", name: "shop.core.Book.price" }, "price"],
    [{ key: "file:src/main/Cart.kt", name: "src/main/Cart.kt" }, "Cart.kt"],
    [{ key: "file:build.gradle.kts", name: "build.gradle.kts" }, "build.gradle.kts"],
    [{ key: "jvm.module:core", name: ":core" }, "core"],
    [{ key: "jvm.package:x|shop.core", name: "shop.core" }, "core"],
    [{ key: "callable:anonymous", name: "shop.<anonymous>" }, undefined],
    [{ key: "k", name: "shop." }, undefined],
    [{ key: "k" }, undefined],
  ])("searches the list for the last part of the name: %j", (address, term) => {
    expect(searchedName(address)).toBe(term);
  });
});

describe("the search for an element whose name was too long for its address", () => {
  test("is not made with what is left of its end, which may be a piece of a folder", () => {
    const path = `${"feature/".repeat(24)}checkout/Cart.kt`;
    const fragment = lastingFragment({ key: `file:${path}`, qualifiedName: path });
    const read = readElementAddress("", fragment);
    expect(read).toMatchObject({ form: "lasting" });
    if (read.form !== "lasting") return;
    expect(read.name).not.toBe(path);
    expect(searchedName(read)).toBeUndefined();
  });
});
