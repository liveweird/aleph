import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import type { ElementSummary } from "../api/elements";
import type { Revision } from "../api/revisions";
import {
  elementDetail,
  elementMeasures,
  elementSummary,
  kindList,
  revisionMeasures,
  revisionResponse,
  scoreSpread,
} from "../test/fixtures";
import { jsonResponse, mockFetch } from "../test/http";
import { renderWithProviders, screen, waitFor, within } from "../test/render";
import { InElementPages } from "../test/sourceScope";
import { signInAsUser } from "../test/session";
import MeasuresOverview from "./MeasuresOverview";

vi.mock("@mantine/charts", () => import("../test/chartStub"));

const found = (name: string, measures = elementMeasures()) =>
  elementSummary({ name, qualifiedName: `shop.${name}`, measures });

const list = (items: ElementSummary[]) => jsonResponse(200, { items, page: 1, pageSize: 1, total: items.length });

/** Each question is told from the others by what it asks the list for. */
function answer(url: string, fanCounted: boolean) {
  const query = new URLSearchParams(url.split("?")[1]);
  if (query.get("sort") === "-cognitive") return list([found("registerRoutes")]);
  const measures = fanCounted ? elementMeasures() : elementMeasures({ fan: undefined });
  if (query.get("sort") === "-fanOut") return list([found("Checkout", measures)]);
  return list([found("Cart", measures)]);
}

function stubApi({ fanCounted = true, elements }: { fanCounted?: boolean; elements?: () => Response } = {}) {
  const api = mockFetch([
    { match: "/api/v1/kinds", respond: () => jsonResponse(200, kindList) },
    { match: "/api/v1/revisions/5", respond: () => jsonResponse(200, revisionResponse()) },
    { match: "/api/v1/revisions/5/elements", respond: elements ?? ((url) => answer(url, fanCounted)) },
    { match: "/api/v1/revisions/5/elements/7", respond: () => jsonResponse(200, elementDetail()) },
  ]);
  vi.stubGlobal("fetch", api);
  return api;
}

const render = (overrides: Partial<Revision> = {}, route = "/") =>
  renderWithProviders(
    <InElementPages>
      <MeasuresOverview revision={revisionResponse({ measures: revisionMeasures(), ...overrides })} />
    </InElementPages>,
    { route },
  );

/** The value of one question or number, as the section lists them. */
const value = (term: string) => screen.getByText(term, { selector: "dt" }).nextElementSibling as HTMLElement;

const asked = (api: ReturnType<typeof stubApi>) =>
  api.mock.calls.map(([url]) => new URLSearchParams(url.split("?")[1]).toString());

describe("Measures on the overview", () => {
  beforeEach(() => signInAsUser());

  afterEach(() => vi.unstubAllGlobals());

  test("answers each question with its first element and leads to the list", async () => {
    const api = stubApi();
    render();

    const hardest = value("Hardest to read");
    expect(await within(hardest).findByRole("link", { name: /registerRoutes/ })).toBeInTheDocument();
    // One score, with the part of it in lambdas beside it.
    expect(hardest).toHaveTextContent("Cognitive score: 172, of which 160 in lambdas");
    expect(within(hardest).getByRole("link", { name: "Show the list: Hardest to read" })).toHaveAttribute(
      "href",
      "/repositories/3/elements?view=hardest",
    );
    const depended = value("Most depended on");
    expect(await within(depended).findByRole("link", { name: /Cart/ })).toBeInTheDocument();
    expect(depended).toHaveTextContent("Used by: 12 +3 candidate");
    const reaches = value("Reaches furthest");
    expect(await within(reaches).findByRole("link", { name: /Checkout/ })).toBeInTheDocument();
    expect(reaches).toHaveTextContent("Uses: 4");
    const queries = asked(api);
    expect(queries).toContain(
      "page=1&pageSize=1&sort=-cognitive&category=CALLABLE&external=false&test=false&origin=WRITTEN",
    );
    expect(queries).toContain("page=1&pageSize=1&sort=-fanIn&category=TYPE&external=false&test=false");
    expect(queries).toContain("page=1&pageSize=1&sort=-fanOut&category=TYPE&external=false&test=false");
    const hotspots = value("Hotspots");
    expect(await within(hotspots).findByRole("link", { name: /Cart/ })).toBeInTheDocument();
    // Both numbers that put it there.
    expect(hotspots).toHaveTextContent("Cognitive score: 172, of which 160 in lambdasChanges: 25, recent 8.5");
    expect(queries).toContain("page=1&pageSize=1&sort=-hotspot&category=CALLABLE&external=false&test=false&origin=WRITTEN");
    expect(value("Shared code that keeps changing")).toBeInTheDocument();
    expect(queries).toContain("page=1&pageSize=1&sort=-recentReaching&category=FILE&external=false&test=false");
    // Five questions, and no list asked for beside theirs.
    expect(queries.filter((query) => query.startsWith("page=1&pageSize=1&"))).toHaveLength(5);
  });

  test("names no leader where no change reached many", async () => {
    const changes = { total: 2, recent: 1, fixes: 0, unknownKind: 0, reaching: 0, recentReaching: 0, reached: 0 };
    stubApi({ elements: () => list([found("Calm.kt", elementMeasures({ changes }))]) });
    render();
    await waitFor(() => expect(value("Shared code that keeps changing")).toHaveTextContent(/^No element\./));
  });

  test("opens the element that leads", async () => {
    stubApi();
    const user = userEvent.setup();
    render();

    await user.click(await within(value("Most depended on")).findByRole("link", { name: /Cart/ }));
    expect(await screen.findByRole("dialog", { name: "Cart" })).toBeInTheDocument();
  });

  test("shows the spread of the scores with its numbers, in words and as a table", async () => {
    stubApi();
    const user = userEvent.setup();
    render();

    expect(
      screen.getByText("Functions written by hand outside tests: 1,509. Constructors and initialisers are not counted."),
    ).toBeInTheDocument();
    expect(value("Median")).toHaveTextContent("0");
    expect(value("90th percentile")).toHaveTextContent("5");
    expect(value("98th percentile")).toHaveTextContent("18");
    // The highest score stands above, at its function, with the part of it in lambdas: never bare.
    expect(screen.queryByText("Highest")).not.toBeInTheDocument();
    const picture = await screen.findByRole("img", { name: /Half of them score 0 or less, and 98% score 18 or less/ });
    expect(picture.getAttribute("aria-label")).not.toContain("172");
    const chart = within(picture).getByTestId("bar-chart");
    // One series, the long tail being the range its label says.
    expect(chart).toHaveAttribute("data-series", "Functions");
    expect(chart).toHaveTextContent('{"range":"≥ 20","functions":1}');
    // One function among thousands is still a bar one can see; a range with none has no bar.
    const least = chart.getAttribute("data-least")?.split(",") ?? [];
    expect(least.at(-1)).toBe("3");
    expect(least).toContain("0");

    const toggle = screen.getByRole("button", { name: "Show the numbers" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    const table = screen.getByRole("table", { name: "Functions by score" });
    expect(within(table).getByRole("row", { name: "0 900" })).toBeInTheDocument();
    expect(within(table).getByRole("row", { name: "≥ 20 1" })).toBeInTheDocument();
  });

  test("has no open range where the scores end early, and names wider ranges by both ends", async () => {
    stubApi();
    const user = userEvent.setup();
    const short = scoreSpread({ p98: 40, max: 41, scores: [{ score: 41, callables: 2 }] });
    render({ measures: revisionMeasures({ complexity: { product: short } }) });

    const chart = await screen.findByTestId("bar-chart");
    expect(chart).not.toHaveTextContent("≥");
    await user.click(screen.getByRole("button", { name: "Show the numbers" }));
    expect(screen.getByRole("row", { name: "39–41 2" })).toBeInTheDocument();
  });

  test("says that a revision was not measured, and asks for nothing", () => {
    const api = stubApi();
    renderWithProviders(<MeasuresOverview revision={revisionResponse()} />);

    expect(screen.getByText("Not measured. Index again.")).toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
  });

  test("does not ask to index again where no file could be read", () => {
    const api = stubApi();
    render({ files: { indexed: 0, syntaxErrors: 0, skipped: 3, noLanguage: 4, withoutReferences: 0 } });

    expect(screen.getByText("Nothing was measured: no file was read.")).toBeInTheDocument();
    expect(screen.queryByText(/Index again/)).not.toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
  });

  test("says a measure that is not there is not measured, never that it is none", () => {
    const api = stubApi();
    render({ measures: { rules: 1, fanCounted: false, changesCounted: false, reachCounted: false } });

    for (const question of ["Most depended on", "Reaches furthest", "Hotspots"]) {
      expect(value(question)).toHaveTextContent("Not measured. Index again.");
    }
    expect(value("Hardest to read")).toHaveTextContent("Complexity was not measured.");
    expect(screen.getByRole("heading", { level: 4, name: "Spread of the scores" }).nextElementSibling).toHaveTextContent(
      "Complexity was not measured.",
    );
    expect(api).not.toHaveBeenCalled();
  });

  test("does not ask to index again where the references of no file were read", () => {
    const api = stubApi();
    render({
      measures: { rules: 1, fanCounted: false, changesCounted: false, reachCounted: false },
      history: { state: "SHALLOW" },
      files: { indexed: 110, syntaxErrors: 4, skipped: 6, noLanguage: 40, withoutReferences: 114 },
    });

    for (const question of ["Most depended on", "Reaches furthest"]) {
      expect(value(question)).toHaveTextContent("Not measured: the references of no file were read.");
    }
    expect(screen.queryByText(/Index again/)).not.toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
  });

  test("names no element that lacks the measure, and says that others were left out where none is found", async () => {
    const files = { indexed: 114, syntaxErrors: 0, skipped: 0, noLanguage: 0, withoutReferences: 90 };
    const changes = { total: 2, recent: 1, fixes: 0, unknownKind: 0 };
    // What was not read comes last in a list, so it is first only where nothing in the list was.
    stubApi({ elements: () => list([found("Stock", elementMeasures({ fan: undefined, changes }))]) });
    const { unmount } = render({ files });
    for (const question of ["Most depended on", "Reaches furthest", "Shared code that keeps changing"]) {
      await waitFor(() => expect(value(question)).toHaveTextContent(/^Not measured\. Dependencies are missing from .*: 90\./));
      expect(value(question)).not.toHaveTextContent("Stock");
    }
    unmount();

    stubApi({ elements: () => list([found("calm.js", elementMeasures({ changes: { ...changes, reaching: 0, recentReaching: 0, reached: 0 } }))]) });
    render({ files });
    await waitFor(() =>
      expect(value("Shared code that keeps changing")).toHaveTextContent(/^No element\. Dependencies are missing from .*: 90\./),
    );
  });

  test("names no leader of what changes reached where the references of no file were read", async () => {
    const api = stubApi();
    render({
      measures: { rules: 1, fanCounted: false, changesCounted: true, reachCounted: true },
      files: { indexed: 114, syntaxErrors: 0, skipped: 0, noLanguage: 0, withoutReferences: 114 },
    });

    expect(await screen.findAllByText("Not measured: the references of no file were read.")).toHaveLength(3);
    expect(api.mock.calls.filter(([url]) => String(url).includes("recentReaching"))).toEqual([]);
  });

  test("says where no function outside tests was measured", async () => {
    stubApi();
    render({ measures: revisionMeasures({ complexity: {} }) });

    expect(screen.getByText("No function written by hand outside tests was measured.")).toBeInTheDocument();
    expect(await within(value("Most depended on")).findByRole("link", { name: /Cart/ })).toBeInTheDocument();
  });

  test("says that unread files are in no score, so that a total is a lower bound", () => {
    stubApi();
    render({
      skipped: [
        { reason: "TOO_LARGE", count: 2 },
        { reason: "SYMLINK", count: 5 },
        { reason: "SUBMODULE", count: 1 },
      ],
      unlisted: [{ reason: "NAME_NOT_UTF8", count: 1 }],
    });

    expect(screen.getByText(/^Files not read: 3\. They are in no score/)).toBeInTheDocument();
  });

  test("says where nothing leads, where a number is missing and where the list cannot be read", async () => {
    stubApi({ elements: () => list([]) });
    const first = render();
    expect(await within(value("Hardest to read")).findByText("No element.")).toBeInTheDocument();
    first.unmount();

    stubApi({ elements: () => list([elementSummary()]) });
    const second = render();
    // A first element without the number, which does not lead anything and is not named.
    expect(await within(value("Most depended on")).findByText("Not measured.")).toBeInTheDocument();
    await waitFor(() => expect(value("Hardest to read")).toHaveTextContent("not measured"));
    second.unmount();

    stubApi({ elements: () => jsonResponse(500, {}) });
    render();
    await waitFor(() => expect(value("Hardest to read")).toHaveTextContent("Load failed (500)"));
    // No element is named: the one link is the way to the list.
    expect(within(value("Hardest to read")).getByRole("link")).toHaveAccessibleName("Show the list: Hardest to read");
    expect(within(value("Hardest to read")).queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("Measures on the overview in a period", () => {
  beforeEach(() => signInAsUser());
  afterEach(() => vi.unstubAllGlobals());

  test("asks each question in the period, and gives one number of the changes", async () => {
    const changes = { total: 4, recent: 4, fixes: 1, unknownKind: 0, reaching: 3, recentReaching: 3 };
    const api = stubApi({ elements: () => list([found("Cart", elementMeasures({ changes }))]) });
    render({}, "/?last=12m");

    await waitFor(() => expect(value("Hotspots")).toHaveTextContent("Changes: 4"));
    expect(value("Hotspots")).not.toHaveTextContent("recent");
    await waitFor(() =>
      expect(value("Shared code that keeps changing")).toHaveTextContent("Changes that reached 5 or more files: 3"),
    );
    expect(value("Shared code that keeps changing")).not.toHaveTextContent("recent");
    // Only the two questions about the history are asked in the period: the others have an answer where a history is too
    // large to count.
    await waitFor(() => expect(asked(api).filter((query) => query.includes("sort="))).toHaveLength(5));
    const inPeriod = asked(api).filter((query) => query.includes("last=12m"));
    expect(inPeriod.map((query) => new URLSearchParams(query).get("sort")).sort()).toEqual(["-hotspot", "-recentReaching"]);
    expect(screen.getByRole("link", { name: "Show the list: Hotspots" })).toHaveAttribute(
      "href",
      "/repositories/3/elements?view=hotspots&last=12m",
    );
  });
});

describe("Measures on the overview in a period that holds no change", () => {
  beforeEach(() => signInAsUser());
  afterEach(() => vi.unstubAllGlobals());

  const changes = { total: 0, recent: 0, fixes: 0, unknownKind: 0, reaching: 0, recentReaching: 0 };
  const answered = (commits: number) => () =>
    jsonResponse(200, {
      items: [found("Cart", elementMeasures({ changes }))],
      page: 1,
      pageSize: 1,
      total: 1,
      period: { last: "30d", commits },
    });

  // Nothing changed in the period, whatever else is not known.
  test("says that the period has no commit before saying that dependencies are not read", async () => {
    stubApi({ elements: answered(0) });
    render({ files: { indexed: 114, syntaxErrors: 0, skipped: 0, noLanguage: 0, withoutReferences: 90 } }, "/?last=30d");

    for (const question of ["Hotspots", "Shared code that keeps changing"]) {
      await waitFor(() => expect(value(question)).toHaveTextContent("No commit was written in this period."));
      expect(value(question)).not.toHaveTextContent(/Dependencies are missing/);
    }
  });

  test("names no hotspot where nothing changed", async () => {
    stubApi({ elements: answered(2) });
    render({}, "/?last=30d");

    await waitFor(() => expect(value("Hotspots")).toHaveTextContent("No element."));
    expect(value("Hotspots")).not.toHaveTextContent("Cart");
    expect(value("Most depended on")).toHaveTextContent("Cart");
  });

  test("says that the period has no commit under the questions about the history alone", async () => {
    stubApi({ elements: answered(0) });
    render({}, "/?last=30d");

    await waitFor(() => expect(value("Hotspots")).toHaveTextContent("No commit was written in this period."));
    await waitFor(() =>
      expect(value("Shared code that keeps changing")).toHaveTextContent("No commit was written in this period."),
    );
    expect(value("Most depended on")).toHaveTextContent("Cart");
  });

  test("says that there is no code to measure where only data was read", () => {
    stubApi();
    render({ measures: revisionMeasures({ noCode: true, fanCounted: false, complexity: undefined }) });

    for (const question of ["Hardest to read", "Most depended on", "Reaches furthest"]) {
      expect(value(question)).toHaveTextContent("There is nothing to measure here: no file of code was read.");
    }
    expect(screen.queryByText(/Index again|Complexity was not measured/)).not.toBeInTheDocument();
  });

  test("names no leader of a question that nothing of the first element's numbers answers", async () => {
    const measures = elementMeasures({ fan: { fanOut: 0, possibleFanOut: 0 } });
    stubApi({ elements: () => list([found("app.name", measures)]) });
    render();

    await waitFor(() => expect(value("Most depended on")).toHaveTextContent("Not measured"));
    expect(within(value("Most depended on")).queryByRole("link", { name: /app\.name/ })).not.toBeInTheDocument();
  });
});
