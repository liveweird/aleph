import { afterEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import type { ElementDetail } from "../api/elements";
import type { Revision } from "../api/revisions";
import { currentRevision, detailMeasures, elementDetail, revisionMeasures, revisionResponse } from "../test/fixtures";
import { jsonResponse, mockFetch } from "../test/http";
import { renderWithProviders, screen, waitFor, within } from "../test/render";
import { InSourceScope } from "../test/sourceScope";
import ElementMeasuresTab from "./ElementMeasuresTab";

function render(
  element: Partial<ElementDetail> = {},
  revision: Partial<Revision> = {},
  onOpenElement: (elementId: number) => void = () => {},
  route = "/",
) {
  return renderWithProviders(
    <ElementMeasuresTab
      element={elementDetail({ measures: detailMeasures(), ...element })}
      revision={revisionResponse({ measures: revisionMeasures(), ...revision })}
      onOpenElement={onOpenElement}
    />,
    { route },
  );
}

/** The value of one fact of the tab. */
const value = (term: string) => screen.getByText(term, { selector: "dt" }).nextElementSibling as HTMLElement;
const part = (title: string) => screen.getByRole("heading", { level: 3, name: title }).closest("section") as HTMLElement;
const rows = () =>
  within(screen.getByRole("table", { name: "What adds to the score of its own code" })).getAllByRole("row").slice(1);

describe("Measures of an element", () => {
  afterEach(() => vi.unstubAllGlobals());

  test("shows the total and the own score, each with its part in lambdas, and where the element stands", () => {
    render();

    expect(value("Total score")).toHaveTextContent("172, of which 160 in lambdas");
    expect(value("Own code")).toHaveTextContent("14, of which 9 in lambdas");
    expect(value("Cyclomatic complexity")).toHaveTextContent("8");
    expect(value("Deepest nesting")).toHaveTextContent("3");
    expect(
      screen.getByText(
        "Its total score is higher than that of 98% of the functions written by hand outside tests in this repository.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Lambdas are functions written in place/)).toBeInTheDocument();
  });

  test("lists the constructs by line with their place, level and points", () => {
    render();

    expect(screen.getByText("Constructs that add points: 2. Constructs in all: 9.")).toBeInTheDocument();
    expect(rows().map((row) => within(row).getAllByRole("cell").map((cell) => cell.textContent))).toEqual([
      ["Cart.kt:14", "Loop", "0", "1", "no"],
      // A construct of a kind this version does not know.
      ["Cart.kt:16", "Other construct", "2", "3", "yes"],
    ]);
  });

  test("says that only the first constructs are listed, and that a depth was not recorded", () => {
    const measures = detailMeasures();
    const own = measures.complexity!;
    render({
      path: undefined,
      measures: {
        ...measures,
        complexity: {
          ...own,
          inPassed: 0,
          percentile: 0,
          own: { cognitive: 0, inPassed: 0, cyclomatic: 1 },
          constructs: { ...own.constructs!, total: 70, withPoints: 53 },
        },
      },
    });

    expect(screen.getByText("First 2 of 53 constructs that add points. Constructs in all: 70.")).toBeInTheDocument();
    expect(value("Deepest nesting")).toHaveTextContent("not recorded");
    expect(value("Total score")).toHaveTextContent(/^172$/);
    // Rounded down to 0: a few, under one in a hundred, may still score lower.
    expect(
      screen.getByText(
        "Fewer than 1% of the functions written by hand outside tests in this repository have a lower total score.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^Lambdas are functions/)).not.toBeInTheDocument();
    expect(within(rows()[0]).getAllByRole("cell")[0]).toHaveTextContent(/^14$/);
  });

  test("says that no construct adds a point, and gives no place among the others where it has none", () => {
    render({
      measures: detailMeasures({
        complexity: { cognitive: 0, inPassed: 0, own: { cognitive: 0, inPassed: 0, cyclomatic: 1 } },
      }),
    });

    expect(screen.getByText("No construct of its own code adds a point.")).toBeInTheDocument();
    expect(screen.queryByText(/higher than that of|lower total score/)).not.toBeInTheDocument();
  });

  test("shows the fan numbers with the possible ones beside them, and what may be missing from them", () => {
    render();

    expect(value("Elements that use it")).toHaveTextContent("12 +3 candidate");
    expect(value("Elements it uses")).toHaveTextContent("4 +1 candidate");
    expect(part("Fan-in and fan-out")).toHaveTextContent(
      "Counted among types, and functions and values that stand in no type.",
    );
    expect(screen.getByText("References, and names a framework looked for, that stayed unresolved inside it: 6. It may use more than shown.")).toBeInTheDocument();
    expect(screen.getByText(/References of the whole index that stayed unresolved: 12%\./)).toBeInTheDocument();
  });

  test("says beside the numbers what the lists of the panel show and they do not count", () => {
    render();

    expect(part("Fan-in and fan-out")).toHaveTextContent(
      "Elements outside the repository and uses written only in test code are not counted here. The tab “Used by” lists the uses in test code, and “Depends on” lists libraries while they are switched on.",
    );
  });

  test("does not say of an element of test code that what tests use is left out", () => {
    render({ test: true });

    expect(part("Fan-in and fan-out")).toHaveTextContent(
      "Elements outside the repository are not counted here; the tab “Depends on” lists them while libraries are switched on.",
    );
    expect(part("Fan-in and fan-out")).not.toHaveTextContent("test code");
  });

  test("does not say none for the uses of a file whose references were not read", () => {
    render(
      {
        referencesRead: false,
        unresolved: 0,
        measures: detailMeasures({ fan: { fanIn: 0, fanOut: 0, possibleFanIn: 0, possibleFanOut: 0, level: "FILE" } }),
      },
      { resolution: undefined },
    );

    expect(value("Elements it uses")).toHaveTextContent("not read");
    expect(value("Elements that use it")).toHaveTextContent(/^0$/);
    expect(screen.queryByText(/stayed unresolved/)).not.toBeInTheDocument();
  });

  const unread = { indexed: 110, syntaxErrors: 4, skipped: 6, noLanguage: 40, withoutReferences: 114 };

  test("does not ask to index again where the references of no file were read", () => {
    render({ measures: undefined }, { measures: undefined, files: unread });

    expect(screen.getByText("Not measured: the references of no file were read.")).toBeInTheDocument();
    expect(screen.queryByText(/Index again/)).not.toBeInTheDocument();
  });

  test("says of a package that it holds no code, and that its total is a lower bound", () => {
    const measures = detailMeasures({ complexity: { cognitive: 40, inPassed: 0 } });
    render({ category: "NAMESPACE", measures });
    expect(value("Own code")).toHaveTextContent("Holds no code of its own.");
    expect(screen.getByText(/the total is at least what is shown/)).toHaveTextContent("Files of the repository that were not read: 6.");
  });

  test("says of each group that is absent that it was not measured", () => {
    render({ fileStatus: "SYNTAX_ERRORS", measures: {} });

    expect(part("Complexity")).toHaveTextContent("Not measured.");
    expect(part("Fan-in and fan-out")).toHaveTextContent("Not measured.");
    expect(screen.getByText(/^The file has syntax errors/)).toBeInTheDocument();
  });

  test("says of a function without its own numbers that they were not measured", () => {
    render({ category: "CALLABLE", measures: { complexity: { cognitive: 3, inPassed: 0 } } });

    expect(value("Total score")).toHaveTextContent("3");
    expect(value("Own code")).toHaveTextContent("not measured");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  test("says how often it changed, how much of that is recent and how many were fixes", () => {
    render();

    const changes = part("Changes");
    expect(changes).toHaveTextContent("Changes25Commits that changed its code or that of anything inside it.");
    expect(value("Recent changes")).toHaveTextContent("8.5");
    expect(value("Fixes")).toHaveTextContent("6");
    // Of the commits whose message tells: 25 without the 5 that do not.
    expect(changes).toHaveTextContent("30% of the 20 commits whose message tells what they are for.");
    expect(value("Of unknown kind")).toHaveTextContent("5");
    expect(changes).toHaveTextContent("Both its score and its recent changes are higher than those of 97.3%");
    expect(changes).toHaveTextContent("Not counted: the commit that created it, merges,");
  });

  test("gives no share of fixes for a few commits, and no place where there is none", () => {
    render({ measures: detailMeasures({ changes: { total: 6, recent: 1, fixes: 2, unknownKind: 2 } }) });

    expect(value("Fixes")).toHaveTextContent("2");
    expect(part("Changes")).not.toHaveTextContent("%");
  });

  test("shows a function that never changed as 0, with nothing to open", () => {
    render({ measures: detailMeasures({ changes: { total: 0, recent: 0, fixes: 0, unknownKind: 0, hotspot: 0 } }) });

    expect(part("Changes")).toHaveTextContent("Changes0");
    expect(within(part("Changes")).queryByRole("button")).not.toBeInTheDocument();
    expect(part("Changes")).not.toHaveTextContent("Both its score");
  });

  test("opens into the commits, which are asked for only then", async () => {
    const api = mockFetch([
      {
        match: /\/api\/v1\/revisions\/5\/elements\/7\/commits/,
        respond: () =>
          jsonResponse(200, {
            items: [{ commit: "0123456789abcdef", authoredAt: 1_700_000_000_000, kind: "FIX", summary: "fix: round <b>up</b>" }],
            page: 1,
            pageSize: 20,
            total: 1,
          }),
      },
    ]);
    vi.stubGlobal("fetch", api);
    render();
    expect(api).not.toHaveBeenCalled();

    const toggle = screen.getByRole("button", { name: "Commits" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);

    const list = await screen.findByRole("list", { name: "Commits that changed it" });
    expect(list).toHaveTextContent("fix: round <b>up</b>");
    expect(list).toHaveTextContent("Fix");
    expect(list).toHaveTextContent("01234567");
    expect(list).not.toHaveTextContent("0123456789");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });

  test.each([
    ["a history that is not all there", { history: { state: "SHALLOW" as const } }, /git fetch --unshallow/],
    ["a history that was not counted", { history: { state: "COMPLETE" as const } }, /Not measured\. Index again\./],
    ["a revision made before there was one", { history: undefined }, /Not measured\. Index again\./],
  ])("says why there are no changes with %s", (_, revision, words) => {
    render(
      { measures: detailMeasures({ changes: undefined }) },
      { ...revision, measures: revisionMeasures({ changesCounted: false, reachCounted: false }) },
    );

    expect(part("Changes")).toHaveTextContent(words);
  });

  test("says of an element whose beginning is not known that it is not measured", () => {
    render({ measures: detailMeasures({ changes: undefined }) });

    expect(part("Changes")).toHaveTextContent("Not measured: the history does not show where it began.");
  });

  test.each([
    ["a revision that was not measured", { measures: undefined }, { measures: undefined }, "Not measured. Index again."],
    ["an element from outside", { external: true, measures: undefined }, {}, "Elements declared outside the repository are not measured."],
    [
      "a revision in which no file was read",
      { measures: undefined },
      { measures: undefined, files: { indexed: 0, syntaxErrors: 0, skipped: 1, noLanguage: 0, withoutReferences: 0 } },
      "Nothing was measured: no file was read.",
    ],
  ])("says why nothing is shown of %s", (_, element, revision, words) => {
    render(element, revision);

    expect(screen.getByText(words)).toBeInTheDocument();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });
});

describe("Measures of an element, with the repository's address known", () => {
  test("leads from each construct to its line of the whole path, where only the file's name is written", () => {
    renderWithProviders(
      <InSourceScope>
        <ElementMeasuresTab
          element={elementDetail({ measures: detailMeasures() })}
          revision={revisionResponse({ measures: revisionMeasures() })}
          onOpenElement={() => {}}
        />
      </InSourceScope>,
    );
    const path = "src/main/kotlin/shop/cart/Cart.kt";
    expect(rows()[0]).toHaveTextContent("Cart.kt:14");
    expect(within(rows()[0]).getByRole("link", { name: `Open ${path}:14 in github.com/acme/shop` })).toHaveAttribute(
      "href",
      `https://github.com/acme/shop/blob/${currentRevision.commit.id}/${path}#L14`,
    );
  });
});

describe("Changes of an element in a period", () => {
  afterEach(() => vi.unstubAllGlobals());

  // As the server answers for one element: no place among the others, and nothing halved.
  const changes = { total: 3, recent: 3, fixes: 1, unknownKind: 0, reaching: 2, recentReaching: 2 };
  const inPeriod = (commits: number): Partial<ElementDetail> => ({
    measures: detailMeasures({ changes }),
    period: { since: "2024-01-02", until: "2024-01-31", commits },
  });

  test("says which days are counted, and gives one number of each", async () => {
    const api = mockFetch([
      {
        match: /\/elements\/7\/commits\?/,
        respond: () => jsonResponse(200, { items: [], page: 1, pageSize: 20, total: 0 }),
      },
    ]);
    vi.stubGlobal("fetch", api);
    render(inPeriod(8), {}, () => {}, "/?since=2024-01-02&until=2024-01-31");

    expect(screen.getByText("History numbers count Jan 2, 2024 to Jan 31, 2024.")).toBeInTheDocument();
    expect(value("Changes")).toHaveTextContent("3");
    expect(screen.queryByText("Recent changes")).not.toBeInTheDocument();
    expect(value("Changes that reached 5 or more others")).toHaveTextContent("2");
    expect(screen.getByText("A change reaches who surely uses what it changed.")).toBeInTheDocument();
    expect(screen.queryByText(/Of them recent|are higher than those/)).not.toBeInTheDocument();

    await userEvent.click(within(part("Changes")).getByRole("button", { name: "Commits" }));
    await waitFor(() =>
      expect(api.mock.calls[0]?.[0]).toMatch(/commits\?page=1&pageSize=20&since=2024-01-02&until=2024-01-31$/),
    );
  });

  test("says that no commit was written in the period", () => {
    render(inPeriod(0));

    expect(within(part("Changes")).getByText("No commit was written in this period.")).toBeInTheDocument();
  });

  // What a setting uses is known, and what uses it is not: its fan numbers leave that out.
  const setting = { fanOut: 0, possibleFanOut: 0, level: "MEMBER" as const };

  test("says of a settings key that what uses it is followed only in part and its own history not at all", () => {
    render({ kind: "appsettings.key", category: "VALUE", measures: { fan: setting } });

    expect(value("Elements that use it")).toHaveTextContent(/^none found outside tests$/);
    expect(value("Elements it uses")).toHaveTextContent(/^0$/);
    expect(part("Changes")).toHaveTextContent(
      "The history of single settings keys is not followed yet. The changes of their settings file are counted.",
    );
  });

  test("says of what a framework made of a function that the function has the numbers", () => {
    render({
      kind: "spring.endpoint",
      category: "CALLABLE",
      evidence: "@RestController, @GetMapping",
      measures: detailMeasures({ complexity: undefined, fan: undefined }),
    });

    expect(screen.getByText(/are measured on the function around it/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Fan-in and fan-out" })).not.toBeInTheDocument();
    expect(screen.queryByText("not measured")).not.toBeInTheDocument();
    expect(part("Changes")).toHaveTextContent("Commits that changed its code");
  });

  test("says of a table that no numbers are measured of it, and not that a function has them", () => {
    render({
      kind: "jakarta.table",
      category: "VALUE",
      evidence: "@Entity, @Table",
      measures: detailMeasures({ complexity: undefined, fan: undefined }),
    });

    expect(screen.getByText(/no complexity, fan-in or fan-out is measured of it/)).toBeInTheDocument();
    expect(screen.queryByText(/function around it/)).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Fan-in and fan-out" })).not.toBeInTheDocument();
    expect(part("Changes")).toHaveTextContent("Commits that changed its code");
  });

  test("says of a settings file that every change of it counts, and where it was read in part", () => {
    render({
      kind: "appsettings.file",
      category: "FILE",
      fileStatus: "SYNTAX_ERRORS",
      measures: detailMeasures({ complexity: undefined, fan: { ...setting, level: "FILE" } }),
    });

    expect(part("Changes")).toHaveTextContent("Any change of the content of a settings file counts, comments and layout included.");
    expect(part("Changes")).not.toHaveTextContent("changed only comments");
    expect(screen.getByText(/^Aleph did not take every line of this file/)).toBeInTheDocument();
    expect(screen.queryByText(/syntax errors/)).not.toBeInTheDocument();
  });
});
