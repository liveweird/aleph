import { describe, expect, test } from "vitest";
import { renderWithProviders } from "../test/render";
import CodeText, { CodeLines } from "./CodeText";
import SourcePlace from "./SourcePlace";

// The container also holds the theme's style tags, so each is read from its own element.
const text = (node: HTMLElement, selector = "bdi") => node.querySelector(selector)?.textContent;

describe("text from the code", () => {
  test("writes out what cannot be seen in a name, the spaces at its ends included", () => {
    const { container } = renderWithProviders(<CodeText text={" pay\u202Eout "} />);
    expect(text(container)).toBe("\\u0020pay\\u202Eout\\u0020");
  });

  test.each([
    ["findByIdOrNull", "find|By|Id|Or|Null"],
    ["com.example.HTTPServer", "com.|example.|HTTP|Server"],
    ["user_location_rules", "user_|location_|rules"],
    ["v2Api", "v2|Api"],
    ["users", "users"],
    ["URL", "URL"],
  ])("offers to break %s between its words, adding no text", (name, broken) => {
    const { container } = renderWithProviders(<CodeText text={name} breaks />);
    expect(text(container)).toBe(name);
    expect(container.querySelector("bdi")!.innerHTML.replaceAll('<wbr aria-hidden="true">', "|")).toBe(broken);
  });

  test("offers no break of its own unless asked", () => {
    const { container } = renderWithProviders(<CodeText text="findById" />);
    expect(container.querySelector("wbr")).toBeNull();
  });

  test("keeps the indentation and line breaks of code, and writes out the rest", () => {
    const { container } = renderWithProviders(<CodeLines text={'fun a(\n\tb: String = "\u200B",\r\n)'} />);
    expect(text(container, "pre")).toBe('fun a(\n    b: String = "\\u200B",\n)');
  });

  test("is text, whatever it looks like", () => {
    const { container } = renderWithProviders(<CodeText text={"<img src=x>"} />);
    expect(container.querySelector("img")).toBeNull();
    expect(text(container)).toBe("<img src=x>");
  });

  test("puts the lines after a path", () => {
    const place = (lineStart?: number, lineEnd?: number) =>
      text(
        renderWithProviders(<SourcePlace path={"a/b\u200B.kt"} lineStart={lineStart} lineEnd={lineEnd} />).container,
        "[dir=ltr]",
      );
    expect(place()).toBe("a/b\\u200B.kt");
    expect(place(3)).toBe("a/b\\u200B.kt:3");
    expect(place(3, 3)).toBe("a/b\\u200B.kt:3");
    expect(place(3, 9)).toBe("a/b\\u200B.kt:3-9");
  });
});
