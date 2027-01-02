import { describe, expect, it } from "vitest";

// A name of an element, a file or a commit leads somewhere in every view, so each is written by one component. A view
// that writes one by itself shows text that looks like the others and leads nowhere. This reads the sources, so what
// it catches is what is named here (.claude/docs/web/element-page.md "Names lead to it").

const SOURCES = import.meta.glob("../**/*.{ts,tsx}", { eager: true, query: "?raw", import: "default" }) as Record<
  string,
  string
>;

const sources = Object.entries(SOURCES)
  .filter(([path]) => !/\.test\.tsx?$/.test(path) && !path.startsWith("./"))
  .map(([path, source]) => [path.replace("../", ""), source]);

/** Words that only the component that leads from them, and where it is defined, may use. */
const WORDS = [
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

/**
 * Ways to write a name that leads nowhere. Each use is listed with the reason why what it writes can be no link, so a
 * new one has to be argued for here.
 */
const LISTS: {
  what: string;
  /** Its one group is what is written. */
  find: RegExp;
  keep?: (written: string) => boolean;
  use: string;
  allowed: [file: string, written: string, why: string][];
}[] = [
  {
    what: "<CodeText>",
    find: /<CodeText\b([\s\S]*?)\/>/g,
    use: "an element's name is written by <ElementLink>, a path by <SourcePlace>; other text is listed here with why",
    allowed: [
      ["components/CommitList.tsx", "text={row.summary}", "a commit's message"],
      ["components/ElementName.tsx", "text={name} breaks={breaks}", "the name itself, which ElementLink, a title and a heading write"],
      ["components/EndpointPathTree.tsx", "text={part}", "a part of a path, which is no element"],
      ["components/EndpointPathTree.tsx", "text={method}", "a method, which is no element"],
      ["components/EndpointTableMatrix.tsx", "text={`/${section}`}", "the first part of a path, which is no element"],
      ["components/ElementRelations.tsx", "text={row.name}", "the name of an unresolved reference, which is no element"],
      ["components/ElementView.tsx", "text={modifier}", "a modifier of a declaration"],
      ["components/ElementView.tsx", "text={element.evidence}", "what a derived element was derived from"],
      ["components/FileGroupName.tsx", "text={word}", "a word of a group, which is no element"],
      ["components/FileGroupName.tsx", "text={around}", "the central file in the picture, whose names select"],
      ["components/FileGroupsPicture.tsx", "text={hint.file.name}", "a tooltip, which holds no link"],
      ["components/FileGroupsPicture.tsx", "text={file.name}", "a tooltip, which holds no link"],
      ["components/JobErrorDetail.tsx", "text={detail}", "what an index job said of its failure"],
      ["components/PackageName.tsx", "text={named[form]}", "a package where no id is given, as in the picture"],
      ["components/PackageName.tsx", "text={named.module}", "a module, which the answer names without its id"],
      ["components/QualifiedName.tsx", "text={qualifiedName}", "stands beside the linked name, or is the element itself"],
      ["components/QueryBar.tsx", "text={part.word}", "a word of the query as it was typed"],
      ["components/RevisionOverview.tsx", "text={commit.summary}", "a commit's message"],
      ["components/RevisionOverview.tsx", "text={row.component}", "a part of Aleph that made the index"],
      ["components/RevisionOverview.tsx", "text={row.version}", "that part's version"],
      ["components/ScopeBreadcrumbs.tsx", "text={element.name}", "a crumb, which changes the scope"],
      ["components/SourceControlFact.tsx", "text={url}", "the repository's address in the source control"],
      ["components/SourceControlModal.tsx", "text={detectedUrl}", "the address read from the repository"],
      ["components/TableName.tsx", "text={holder}", "what tells a table from another of its name, inside its link"],
      ["components/TableUsePanel.tsx", "text={use.note}", "what a use rests on, which is no element"],
      ["pages/RepositoryElement.tsx", "text={name}", "the heading of a page with no element to show"],
    ],
  },
  {
    what: "<SourcePlace> without elementId",
    find: /<SourcePlace\b([\s\S]*?)\/>/g,
    keep: (props) => !/\belementId=/.test(props),
    use: "pass elementId where the file's element is known, so that the path leads to its page",
    allowed: [
      ["components/DependencyDrawer.tsx", "path={site.path} lineStart={site.line}", "a place, whose file has no id"],
      ["components/ElementMeasuresTab.tsx", "path={element.path} shown={file} lineStart={item.line}", "lines of its own file"],
      ["components/ElementRelations.tsx", "path={row.path} lineStart={row.line}", "a place, whose file has no id"],
      ["components/QualifiedName.tsx", "path={qualifiedName}", "stands beside the linked name, or is the element itself"],
    ],
  },
  {
    what: "revealHidden written as the content of an element",
    find: /(?:>|^)[ \t]*\{revealHidden\(([^\n]*?)\)\}/gm,
    use: "a name is written by <ElementLink>, which writes out what is hidden itself; other text is listed here with why",
    allowed: [
      ["components/CodeMap.tsx", "box.label", "the label of a box of the map, which goes into it"],
      ["components/DependencyDrawer.tsx", "kindLabels.get(site.kind) ?? kindWords(site.kind)", "a kind of dependency"],
      ["components/DependencyDrawer.tsx", "site.note", "what the indexer noted of a place"],
      ["components/ReachPicture.tsx", "frame.label", "a frame of the picture, which is no link"],
      ["components/ReachPicture.tsx", "name", "the centre of the picture, which lets go"],
    ],
  },
];

describe("names that lead somewhere", () => {
  it.each(WORDS)("$word is used only where the rule says", ({ word, allowed, use }) => {
    const offenders = sources
      .filter(([path, source]) => !allowed.includes(path) && new RegExp(`\\b${word}\\b`).test(source))
      .map(([path]) => path);
    expect(offenders, `${word} is not for a view: ${use}. See web/src/test/names.test.ts.`).toEqual([]);
    // A rule whose word is gone, or whose file is, would pass whatever the views write.
    expect(sources.filter(([path]) => allowed.includes(path))).toHaveLength(allowed.length);
  });

  // Compared as lists, so that an entry nothing matches any more fails as a new use does.
  it.each(LISTS)("lists why each $what is no link", ({ find, keep = () => true, use, allowed }) => {
    const found = sources.flatMap(([path, source]) =>
      [...source.matchAll(find)]
        .map(([, written]) => written.replace(/\s+/g, " ").trim())
        .filter(keep)
        .map((written) => `${path}: ${written}`),
    );
    expect(found.sort(), `${use}. See web/src/test/names.test.ts.`).toEqual(
      allowed.map(([path, written]) => `${path}: ${written}`).sort(),
    );
  });
});
