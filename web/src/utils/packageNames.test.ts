import { describe, expect, test } from "vitest";
import { withoutCommonStart } from "./packageNames";

const shortened = (names: string[]) => names.map(withoutCommonStart(names));

describe("names of packages and folders", () => {
  test("leave off what all of them begin with, by their own separator", () => {
    expect(shortened(["dev.shop.cart", "dev.shop.pay.card"])).toEqual(["cart", "pay.card"]);
    expect(shortened(["web/src/pages", "web/src/api"])).toEqual(["pages", "api"]);
  });

  test("keep a name that is nothing but that beginning", () => {
    expect(shortened(["dev.shop", "dev.shop.pay"])).toEqual(["dev.shop", "pay"]);
  });

  test("keep a lone name and names without parts as they are", () => {
    expect(shortened(["dev.shop"])).toEqual(["dev.shop"]);
    expect(shortened(["cart", "pay"])).toEqual(["cart", "pay"]);
  });
});
