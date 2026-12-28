import { describe, expect, it } from "vitest";

// A name of an element, a file or a commit leads somewhere in every view, so each is written by one component. A view
// that writes one by itself shows text that looks like the others and leads nowhere (.claude/docs/web/element-page.md).

const SOURCES = import.meta.glob("../**/*.{ts,tsx}", { eager: true, query: "?raw", import: "default" }) as Record<
  string,
  string
>;

const RULES = [
  {
    word: "ElementName",
    // The panel's title and the page's heading name the element they are about, so there is nowhere to lead.
    allowed: ["components/ElementName.tsx", "components/ElementLink.tsx", "components/ElementDrawer.tsx", "pages/RepositoryElement.tsx"],
    use: "write an element's name with <ElementLink element={…}>, which leads to the element's page",
  },
  {
    word: "CodePath",
    allowed: ["components/CodeText.tsx", "components/SourcePlace.tsx"],
    use: "write a path with <SourcePlace path={…} elementId={…}>, which leads to the file's page and its source",
  },
  {
    word: "shortCommit",
    allowed: ["utils/commit.ts", "components/CommitRef.tsx"],
    use: "write a commit id with <CommitRef commit={…}>, which leads to the commit in the source control",
  },
];

const sources = Object.entries(SOURCES)
  .filter(([path]) => !/\.test\.tsx?$/.test(path) && !path.startsWith("./"))
  .map(([path, source]) => [path.replace("../", ""), source]);

describe("names that lead somewhere", () => {
  it.each(RULES)("$word is used only where the rule says", ({ word, allowed, use }) => {
    const offenders = sources
      .filter(([path, source]) => !allowed.includes(path) && new RegExp(`\\b${word}\\b`).test(source))
      .map(([path]) => path);
    expect(offenders, `${word} is not for a view: ${use}. See web/src/test/names.test.ts.`).toEqual([]);
    // A rule whose word is gone, or whose file is, would pass whatever the views write.
    expect(sources.filter(([path]) => allowed.includes(path))).toHaveLength(allowed.length);
  });
});
