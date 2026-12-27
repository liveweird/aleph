import { describe, expect, test } from "vitest";
import type { ElementDetail } from "../api/elements";
import type { Revision } from "../api/revisions";
import { detailMeasures, elementDetail, revisionMeasures, revisionResponse } from "../test/fixtures";
import { renderWithProviders, screen, within } from "../test/render";
import ElementMeasuresTab from "./ElementMeasuresTab";

function render(element: Partial<ElementDetail> = {}, revision: Partial<Revision> = {}) {
  return renderWithProviders(
    <ElementMeasuresTab
      element={elementDetail({ measures: detailMeasures(), ...element })}
      revision={revisionResponse({ measures: revisionMeasures(), ...revision })}
    />,
  );
}

/** The value of one fact of the tab. */
const value = (term: string) => screen.getByText(term, { selector: "dt" }).nextElementSibling as HTMLElement;
const part = (title: string) => screen.getByRole("heading", { level: 3, name: title }).closest("section") as HTMLElement;
const rows = () =>
  within(screen.getByRole("table", { name: "What adds to the score of its own code" })).getAllByRole("row").slice(1);

describe("Measures of an element", () => {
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
    expect(screen.getByText("References written inside it that stayed unresolved: 6. It may use more than shown.")).toBeInTheDocument();
    expect(screen.getByText(/References of the whole index that stayed unresolved: 12%\./)).toBeInTheDocument();
  });

  test("says beside the numbers what the lists of the panel show and they do not count", () => {
    render();

    expect(part("Fan-in and fan-out")).toHaveTextContent(
      "Elements outside the repository and uses written only in test code are not counted here; the tabs “Depends on” and “Used by” show them.",
    );
  });

  test("does not say of an element of test code that what tests use is left out", () => {
    render({ test: true });

    expect(part("Fan-in and fan-out")).toHaveTextContent(
      "Elements outside the repository are not counted here; the tab “Depends on” shows them.",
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
