import { describe, expect, it } from "vitest";
import styles from "./Tables.module.css?raw";

// happy-dom lays nothing out, so what keeps a focused name in view is read from the style sheet.
const declared = (selector: string) => {
  const from = styles.indexOf(`${selector} {`);
  expect(from, selector).toBeGreaterThanOrEqual(0);
  return styles.slice(from, styles.indexOf("}", from));
};

describe("the names of the matrix", () => {
  it("are scrolled clear of the head where the page scrolls, and of the column of the rest", () => {
    expect(declared(".viewport[data-fits] .matrix tbody a")).toMatch(
      /scroll-margin-block-start: calc\(var\(--app-shell-header-height, 0px\) \+ 10rem\);/,
    );
    // On the region, not on the name: the box around a column's name would clip a margin of the name.
    expect(declared(".viewport")).toMatch(/scroll-padding-inline-end: calc\(var\(--column\) \+ 0\.5rem\);/);
  });
});
