import { describe, expect, test } from "vitest";
import { renderWithProviders } from "../test/render";
import FolderPath from "./FolderPath";

/** What the path reads as, and the characters written out in it. */
function shown(location: string) {
  const { container, unmount } = renderWithProviders(<FolderPath location={location} />);
  const path = container.querySelector('[dir="ltr"]')!;
  const result = {
    text: path.textContent,
    names: [...path.querySelectorAll("bdi")].map((name) => name.textContent),
    written: [...path.querySelectorAll("bdi span")].map((part) => part.textContent),
  };
  unmount();
  return result;
}

describe("FolderPath", () => {
  test("shows the path whole, each name isolated and markup as text", () => {
    expect(shown("kotlin/<b>shop</b>/שלום")).toEqual({
      text: "kotlin/<b>shop</b>/שלום",
      // The slashes inside the markup separate names like any others.
      names: ["kotlin", "<b>shop<", "b>", "שלום"],
      written: [],
    });
  });

  test("a space inside a name stays a space; one that begins or ends a name is written out", () => {
    expect(shown("with space").written).toEqual([]);
    expect(shown(" shop /a  b")).toMatchObject({ text: "\\u0020shop\\u0020/a  b", written: ["\\u0020", "\\u0020"] });
  });

  test.each([
    ["a zero-width space", "sh\u200bop", "sh\\u200Bop"],
    ["a soft hyphen", "sh\u00adop", "sh\\u00ADop"],
    ["a no-break space", "my\u00a0shop", "my\\u00A0shop"],
    ["a blank Braille cell", "shop\u2800", "shop\\u2800"],
    ["a tag character beyond the basic plane", "shop\u{e0041}", "shop\\uDB40\\uDC41"],
  ])("writes out %s", (_what, location, text) => {
    expect(shown(location).text).toBe(text);
  });

  test("says what a lone dot stands for", () => {
    const { container } = renderWithProviders(<FolderPath location="." />);
    expect(container).toHaveTextContent(". (the folder of repositories itself)");
  });
});
