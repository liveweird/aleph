import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import type { ElementReach } from "../api/codeMap";
import i18n from "../i18n";
import { currentRevision, elementDetail, elementMeasures, indexJob, kindList, repositoryResponse, revisionMeasures, revisionResponse, sourceControl } from "../test/fixtures";
import { jsonResponse, mockFetch } from "../test/http";
import { act, cleanup, renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsUser } from "../test/session";
import RepositoryReach from "./RepositoryReach";

vi.mock("@mantine/hooks", async (original) => ({
  ...(await original<typeof import("@mantine/hooks")>()),
  useElementSize: () => ({ ref: () => undefined, width: 1000, height: 600 }),
}));

const changed = (reaching: number, recentReaching: number) =>
  elementMeasures({ changes: { total: 25, recent: 8.46, fixes: 6, unknownKind: 5, reaching, recentReaching, reached: 6 } });
const row = (id: number, name: string, reaching: number) => ({
  ...elementDetail({ id, name, category: "FILE", measures: undefined }),
  measures: changed(reaching, reaching / 2),
});
const member = (id: number, name: string, line: number) => ({ id, name, line, owner: "Rates", kind: "kotlin.function", category: "CALLABLE" as const, changes: id });
const reached = (id: number, name: string, parent: string, changes: number) => ({
  id, name, path: `src/${name}`, parent: { id: parent.length, name: parent }, changes, direct: true,
});
const REACH: ElementReach = {
  members: [member(21, "base", 9), member(22, "rare", 7)],
  files: [reached(31, "Rome.kt", "offices", 3), reached(32, "North.kt", "desk", 2)],
  links: [
    { memberId: 21, fileId: 31, changes: 2, direct: false },
    { memberId: 21, fileId: 32, changes: 2, direct: false },
    { memberId: 22, fileId: 31, changes: 1, direct: true },
  ],
  totalFiles: 2,
  truncated: false,
};

function stubApi({ rows = [row(7, "Rates.kt", 3), row(8, "Other.kt", 1), row(9, "Calm.kt", 0)], reach = REACH as ElementReach | Response | Promise<Response>, measures = revisionMeasures() as ReturnType<typeof revisionMeasures> | Response, control = repositoryResponse().sourceControl, withoutReferences = 0 } = {}) {
  const api = mockFetch([
    { match: "/api/v1/repositories/3", respond: () => jsonResponse(200, repositoryResponse({ currentRevision, latestJob: indexJob(), sourceControl: control })) },
    { match: /\/api\/v1\/revisions\/\d+$/, respond: () => (measures instanceof Response ? measures : jsonResponse(200, revisionResponse({ measures, files: { ...revisionResponse().files, withoutReferences } }))) },
    { match: "/api/v1/kinds", respond: () => jsonResponse(200, kindList) },
    { match: /\/elements\?/, respond: () => jsonResponse(200, { items: rows, page: 1, pageSize: 100, total: rows.length }) },
    { match: /\/elements\/\d+\/reach$/, respond: () => (reach instanceof Response || reach instanceof Promise ? reach : jsonResponse(200, reach)) },
    {
      match: /\/elements\/\d+\/commits\?/,
      respond: () =>
        jsonResponse(200, {
          items: [{ commit: "89abcdef0123456789abcdef0123456789abcdef", authoredAt: 1_790_000_000_000, kind: "FIX", summary: "fix: the base", reached: { others: 6, through: { id: 21, name: "base" } } }],
          page: 1, pageSize: 20, total: 1,
        }),
    },
    { match: "/api/v1/revisions/5/elements/77", respond: () => jsonResponse(200, row(77, "TestSupport.kt", 2)) },
    { match: "/api/v1/revisions/5/elements/9", respond: () => jsonResponse(200, row(9, "Calm.kt", 0)) },
    { match: /\/api\/v1\/revisions\/5\/elements\/\d+$/, respond: () => jsonResponse(200, elementDetail()) },
    { match: /\/dependencies\?/, respond: () => jsonResponse(200, { items: [], page: 1, pageSize: 20, total: 0, leftOut: { external: 0 } }) },
  ]);
  vi.stubGlobal("fetch", api);
  return api;
}

const renderPage = (search = "") =>
  renderWithProviders(
    <Routes>
      <Route path="/repositories/:id/map/reach" element={<RepositoryReach />} />
    </Routes>,
    { route: `/repositories/3/map/reach${search}` },
  );
const thePicture = () => screen.findByRole("group", { name: /^What the changes of/ });
const urls = (api: ReturnType<typeof stubApi>) => api.mock.calls.map(([url]) => url);

describe("the reach of a file", () => {
  beforeEach(() => signInAsUser());
  afterEach(async () => {
    // Unmounted first, or what still listens to the language changes outside `act`.
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
    await i18n.changeLanguage("en");
  });

  test("starts with the strongest file, and says what carried its changes where", async () => {
    const api = stubApi();
    renderPage();
    const picture = await thePicture();
    expect(picture).toHaveAccessibleName(/Rates\.kt/);
    expect(within(picture).getByRole("button", { name: "base 21 → 2. Rates.base, line 9. Changes: 21. Files reached: 2, of them by direct use: 0." })).toHaveTextContent("base 21 → 2");
    expect(within(picture).getByRole("button", { name: "Rome.kt 3. src/Rome.kt. Changes that reached it: 3." })).toBeInTheDocument();
    expect(screen.getByText("2 of 2 files")).toBeInTheDocument();
    expect(await screen.findByText(/reached 6, most through/)).toBeInTheDocument();
    // What a change reached most through, the file shown, and the function that reaches the most are named as links.
    const page = (id: number) => `/repositories/3/element?revision=5&id=${id}`;
    const commits = screen.getByRole("list", { name: "The changes that reached 5 or more" });
    expect(within(commits).getByRole("link", { name: "base" })).toHaveAttribute("href", page(21));
    // The row's qualified name is its path here.
    expect(screen.getByRole("link", { name: /shop\.cart\.Cart$/ })).toHaveAttribute("href", page(7));
    expect(screen.getByText("Reaches the most").nextElementSibling?.querySelector("a")).toHaveAttribute("href", page(21));
    expect(urls(api).some((url) => url.includes("/elements/7/commits?") && url.includes("reaching=true"))).toBe(true);
    // The nav says where this page belongs.
    expect(screen.getByRole("link", { name: "Map" })).toHaveAttribute("aria-current", "page");
  });

  test.each([
    ["while it is read", () => new Promise<Response>(() => {})],
    ["when it could not be read", () => jsonResponse(500, {})],
  ])("says which file it is, with the ways to it, %s", async (_, answer) => {
    stubApi({ reach: answer(), control: sourceControl });
    renderPage();
    const path = await screen.findByRole("link", { name: /shop\.cart\.Cart$/ });

    expect(path).toHaveAttribute("href", "/repositories/3/element?revision=5&id=7");
    expect(screen.getByRole("link", { name: /^Open .*shop\.cart\.Cart in github\.com\/acme\/shop$/ })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /^What the changes of/ })).not.toBeInTheDocument();
    await userEvent.click(path);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  test("shows the lines of what is chosen, keeps them, and opens its panel", async () => {
    stubApi();
    renderPage();
    const picture = await thePicture();
    const rare = within(picture).getByRole("button", { name: /Rates\.rare,/ });
    await userEvent.click(rare);
    await userEvent.unhover(rare);
    expect(rare).toHaveAttribute("aria-pressed", "true");
    expect(picture.querySelectorAll("path[data-on]")).toHaveLength(1);
    expect(within(picture).getByRole("button", { name: /North\.kt/ })).toHaveAttribute("data-off");
    expect(within(picture).getByRole("button", { name: /Rome\.kt/ })).not.toHaveAttribute("data-off");

    expect(screen.getByRole("link", { name: "Open rare" }).getAttribute("href")).toMatch(/&id=\d+$/);
    await userEvent.click(screen.getByRole("link", { name: "Open rare" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Let go" }));
    expect(rare).toHaveAttribute("aria-pressed", "false");
  });

  test("is one stop for the Tab key; the arrow keys move and Escape lets go", async () => {
    stubApi();
    renderPage();
    const picture = await thePicture();
    const base = within(picture).getByRole("button", { name: /Rates\.base,/ });
    expect(within(picture).getAllByRole("button").filter((one) => one.tabIndex === 0)).toEqual([base]);
    act(() => base.focus());
    await userEvent.keyboard("{ArrowDown}");
    expect(within(picture).getByRole("button", { name: /Rates\.rare,/ })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(document.activeElement).toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement).toHaveAttribute("aria-pressed", "false");
  });

  test("folds the weakest functions until they are asked for", async () => {
    const members = Array.from({ length: 20 }, (_, n) => member(200 + n, `f${n}`, n + 1));
    stubApi({ reach: { ...REACH, members, links: members.map(({ id }) => ({ memberId: id, fileId: 31, changes: 1, direct: true })) } });
    renderPage();
    const picture = await thePicture();
    expect(within(picture).queryByRole("button", { name: /Rates\.f19,/ })).not.toBeInTheDocument();
    await userEvent.click(within(picture).getByRole("button", { name: "4 more, show them" }));
    expect(within(picture).getByRole("button", { name: /Rates\.f19,/ })).toBeInTheDocument();
    // The row it was on is gone: the first of those it stood for has the focus, and only that one's line is shown.
    expect(within(picture).getByRole("button", { name: /Rates\.f16,/ })).toHaveFocus();
    expect(picture.querySelectorAll("path[data-on]")).toHaveLength(1);
    await userEvent.click(within(picture).getByRole("button", { name: /Rates\.f19,/ }));
    await userEvent.click(screen.getByRole("button", { name: "Show the strongest only" }));
    // What was kept is folded away and no longer greys the rest.
    expect(within(picture).getByRole("button", { name: "4 more, show them" })).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Let go" })).not.toBeInTheDocument();
    expect(picture.querySelectorAll("path[data-on]")).toHaveLength(1);
    expect(within(picture).queryByRole("button", { name: /Rates\.f19,/ })).not.toBeInTheDocument();
  });

  test("offers only files that reached many, and moves to the chosen one", async () => {
    const api = stubApi();
    renderPage();
    await thePicture();
    await userEvent.click(screen.getByRole("combobox", { name: "File" }));
    expect(screen.getAllByRole("option").map((one) => one.textContent)).toEqual(["Rates.kt (1.5)", "Other.kt (0.5)"]);
    await userEvent.click(screen.getByRole("option", { name: "Other.kt (0.5)" }));
    await waitFor(() => expect(urls(api).some((url) => url.endsWith("/elements/8/reach"))).toBe(true));
  });

  test("finds a file that is not among those offered, and says when it reached nobody", async () => {
    stubApi();
    const { unmount } = renderPage("?revision=5&file=77");
    expect(await thePicture()).toHaveAccessibleName(/TestSupport\.kt/);
    unmount();
    renderPage("?revision=5&file=9");
    expect(await screen.findByText("No change of this file reached 5 others.")).toBeInTheDocument();
  });

  test("says that it was not counted, never that there is none", async () => {
    stubApi({ rows: [], measures: revisionMeasures({ reachCounted: false }) });
    renderPage();
    expect(await screen.findByText(/was not counted in this index/)).toBeInTheDocument();
    expect(screen.queryByText(/No file here has a change/)).not.toBeInTheDocument();
  });

  test("says that it could not load, never that there is none", async () => {
    stubApi({ rows: [], measures: jsonResponse(404, {}) });
    renderPage();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText(/No file here has a change/)).not.toBeInTheDocument();
  });

  test("tells two files of one name apart", async () => {
    const twin = (id: number, path: string) => ({ ...row(id, "Routes.kt", 2), qualifiedName: path });
    stubApi({ rows: [twin(7, "a/Routes.kt"), twin(8, "b/Routes.kt")] });
    renderPage();
    await thePicture();
    expect(screen.getByRole("combobox", { name: "File" })).toHaveValue("a/Routes.kt (1.0)");
  });

  test("says that the address is of another index, that nothing is there, what is cut and what failed", async () => {
    stubApi({ reach: { ...REACH, truncated: true, totalFiles: 900 } });
    let view = renderPage("?revision=4&file=8");
    expect(await thePicture()).toHaveAccessibleName(/Rates\.kt/);
    expect(screen.getByText(/A newer index replaced/)).toBeInTheDocument();
    expect(screen.getByText(/Only the strongest are drawn: 2 of 900 files/)).toBeInTheDocument();
    view.unmount();
    stubApi({ rows: [] });
    view = renderPage();
    expect(await screen.findByText(/No file here has a change that reached 5 others/)).toBeInTheDocument();
    expect(screen.queryByText(/Dependencies are missing/)).not.toBeInTheDocument();
    view.unmount();
    // None among the files that were read for it says nothing of the others.
    stubApi({ rows: [], withoutReferences: 7 });
    view = renderPage();
    expect(await screen.findByText(/reached 5 others\. Dependencies are missing from .*: 7\.$/)).toBeInTheDocument();
    view.unmount();
    stubApi({ reach: jsonResponse(500, {}) });
    renderPage();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  test("speaks Polish", async () => {
    await i18n.changeLanguage("pl");
    stubApi();
    renderPage();
    expect(await screen.findByRole("group", { name: /^Dokąd sięgnęły zmiany pliku Rates\.kt/ })).toBeInTheDocument();
  });
});

describe("the reach of a file, with the repository's address known", () => {
  beforeEach(() => signInAsUser());
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  test("leads to the file, to the function and the file that are chosen, and to each commit", async () => {
    stubApi({ rows: [{ ...row(7, "Rates.kt", 3), qualifiedName: "src/Rates.kt" }], control: sourceControl });
    renderPage();
    const picture = await thePicture();
    const repository = "https://github.com/acme/shop";
    const file = `${repository}/blob/${currentRevision.commit.id}/src`;
    const link = (place: string) => screen.getByRole("link", { name: `Open ${place} in github.com/acme/shop` });

    expect(link("src/Rates.kt")).toHaveAttribute("href", `${file}/Rates.kt`);
    expect(screen.queryByRole("link", { name: "Open src/Rates.kt:9 in github.com/acme/shop" })).not.toBeInTheDocument();

    await userEvent.click(within(picture).getByRole("button", { name: /Rates\.base,/ }));
    expect(link("src/Rates.kt:9")).toHaveAttribute("href", `${file}/Rates.kt#L9`);
    await userEvent.click(within(picture).getByRole("button", { name: /^Rome\.kt/ }));
    expect(link("src/Rome.kt")).toHaveAttribute("href", `${file}/Rome.kt`);
    // No link is inside a button of the picture.
    expect(picture.querySelector("a")).toBeNull();

    expect(await screen.findByRole("link", { name: "Open commit 89abcdef in github.com/acme/shop" })).toHaveAttribute(
      "href",
      `${repository}/commit/89abcdef0123456789abcdef0123456789abcdef`,
    );
  });
});

describe("the reach of a file in a period", () => {
  beforeEach(() => signInAsUser());
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  test("narrows the files and the commits, and says that the picture counts the whole history", async () => {
    // In a period nothing fades, so the server answers the same number twice.
    const api = stubApi({
      rows: [{ ...row(7, "Rates.kt", 3), measures: changed(3, 3) }, row(9, "Calm.kt", 0)],
    });
    renderPage("?last=30d");

    await thePicture();

    expect(
      screen.getByText(/^The files reached, the element that reaches the most and the picture count the whole history/),
    ).toBeInTheDocument();
    expect(screen.getByText("Files with a change in the period that reached at least 5 others, the most first.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to the map" })).toHaveAttribute("href", "/repositories/3/map?last=30d");
    expect(screen.getByRole("combobox", { name: "File" })).toHaveValue("Rates.kt (3)");
    expect(screen.queryByText(/^Recent:/)).not.toBeInTheDocument();
    await waitFor(() => expect(urls(api).some((url) => /\/elements\/7\/commits\?.*last=30d/.test(url))).toBe(true));
    expect(urls(api).some((url) => /\/elements\?.*last=30d/.test(url))).toBe(true);
  });
});

describe("the reach of a named file that reached nothing in the period", () => {
  beforeEach(() => signInAsUser());
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  const NOTHING = "No change of this file in the period reached 5 others.";
  const EMPTY_PERIOD = "No commit was written in this period.";

  /** The list of the period offers nothing that reached; the named file is asked for by itself. */
  function stubQuiet({ reach = REACH, commits = 3, rows = [row(9, "Calm.kt", 0)], withoutReferences = 0 } = {}) {
    const api = mockFetch([
      { match: "/api/v1/repositories/3", respond: () => jsonResponse(200, repositoryResponse({ currentRevision, latestJob: indexJob() })) },
      { match: /\/api\/v1\/revisions\/\d+$/, respond: () => jsonResponse(200, revisionResponse({ measures: revisionMeasures(), files: { ...revisionResponse().files, withoutReferences } })) },
      { match: "/api/v1/kinds", respond: () => jsonResponse(200, kindList) },
      {
        match: /\/elements\?/,
        respond: () => jsonResponse(200, { items: rows, page: 1, pageSize: 100, total: rows.length, period: { last: "30d", commits } }),
      },
      { match: /\/elements\/7\?last=30d$/, respond: () => jsonResponse(200, row(7, "Rates.kt", 0)) },
      { match: /\/elements\/7\/reach$/, respond: () => jsonResponse(200, reach) },
    ]);
    vi.stubGlobal("fetch", api);
    return api;
  }

  test("keeps the picture of the whole history, says what the period holds, and lists no commits", async () => {
    stubQuiet();
    renderPage("?revision=5&file=7&last=30d");

    await thePicture();

    expect(screen.getByText(NOTHING)).toBeInTheDocument();
    expect(screen.getByText(/the picture count the whole history/)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "File" })).toHaveValue("Rates.kt (0)");
    expect(screen.queryByRole("heading", { name: "The changes that reached 5 or more" })).not.toBeInTheDocument();
    expect(screen.queryByText("No change of this file reached 5 others.")).not.toBeInTheDocument();
  });

  test("draws nothing where the whole history reached nothing either", async () => {
    stubQuiet({ reach: { ...REACH, members: [], files: [], links: [], totalFiles: 0 } });
    renderPage("?revision=5&file=7&last=30d");

    expect(await screen.findByText(NOTHING)).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /^What the changes of/ })).not.toBeInTheDocument();
  });

  test("says that the period has no commit, beside the picture or alone, and leads back", async () => {
    stubQuiet({ commits: 0 });
    const view = renderPage("?revision=5&file=7&last=30d");
    await thePicture();
    expect(screen.getByText(EMPTY_PERIOD, { exact: false })).toBeInTheDocument();
    expect(screen.queryByText(NOTHING)).not.toBeInTheDocument();
    // Beside the one of the line under the pages of the repository.
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Show the whole history" })).toHaveLength(2));
    view.unmount();

    stubQuiet({ commits: 0, reach: { ...REACH, members: [], files: [], links: [], totalFiles: 0 } });
    const bare = renderPage("?revision=5&file=7&last=30d");
    expect(await screen.findByText(EMPTY_PERIOD)).toBeInTheDocument();
    bare.unmount();

    stubQuiet({ commits: 0, rows: [] });
    renderPage("?last=30d");
    expect(await screen.findByText(EMPTY_PERIOD)).toBeInTheDocument();
    // The second is the view's own, after the line's.
    await userEvent.click(screen.getAllByRole("button", { name: "Show the whole history" })[1]);
    expect(await screen.findByText("No file here has a change that reached 5 others.")).toBeInTheDocument();
  });

  test("says of the period that no file has a change that reached that far in it", async () => {
    stubQuiet({ rows: [] });
    renderPage("?last=30d");

    expect(await screen.findByText("No file here has a change in the period that reached 5 others.")).toBeInTheDocument();
    // Only the line under the pages of the repository leads back: the view offers no way of its own.
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Show the whole history" })).toHaveLength(1));
  });

  // "No file" is among those that were read. A period with no commit has none, whatever was read.
  test("says that dependencies are not read beside no file in the period, not beside no commit in it", async () => {
    stubQuiet({ rows: [], withoutReferences: 7 });
    const view = renderPage("?last=30d");
    expect(
      await screen.findByText(/^No file here has a change in the period that reached 5 others\. Dependencies are missing from .*: 7\.$/),
    ).toBeInTheDocument();
    view.unmount();

    stubQuiet({ commits: 0, rows: [], withoutReferences: 7 });
    renderPage("?last=30d");
    expect(await screen.findByText(EMPTY_PERIOD)).toBeInTheDocument();
    expect(screen.queryByText(/Dependencies are missing/)).not.toBeInTheDocument();
  });
});
