import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { QueryClient } from "@tanstack/react-query";
import type { CoChange } from "../api/coChanges";
import type { RepositoryResponse } from "../api/repositories";
import type { Revision } from "../api/revisions";
import i18n from "../i18n";
import {
  coChange,
  coChangeHistory,
  currentRevision,
  elementDetail,
  indexJob,
  kindList,
  repositoryResponse,
  revisionResponse,
  sourceControl,
} from "../test/fixtures";
import { jsonResponse, mockFetch } from "../test/http";
import { act, renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsUser } from "../test/session";
import RepositoryCoChanges from "./RepositoryCoChanges";

const INDEXED = repositoryResponse({ currentRevision, latestJob: indexJob() });
const REINDEXED = repositoryResponse({ currentRevision: { ...currentRevision, id: 6 }, latestJob: indexJob() });

interface Answers {
  repository?: () => RepositoryResponse;
  revision?: Partial<Revision>;
  revisionFails?: boolean;
  pairs?: (url: string) => CoChange[] | Response;
  total?: number;
}

function stubApi(answers: Answers = {}) {
  const api = mockFetch([
    { match: "/api/v1/repositories/3", respond: () => jsonResponse(200, answers.repository?.() ?? INDEXED) },
    {
      match: /\/api\/v1\/revisions\/\d+$/,
      respond: () =>
        answers.revisionFails
          ? jsonResponse(500, {})
          : jsonResponse(200, revisionResponse({ history: coChangeHistory, ...answers.revision })),
    },
    { match: "/api/v1/kinds", respond: () => jsonResponse(200, kindList) },
    {
      match: /\/co-changes\/\d+\/commits\?/,
      respond: () =>
        jsonResponse(200, {
          items: [
            {
              commit: "89abcdef0123456789abcdef0123456789abcdef",
              authoredAt: 1_790_000_000_000,
              kind: "FIX",
              summary: "fix: keep the totals together",
            },
          ],
          page: 1,
          pageSize: 20,
          total: 1,
        }),
    },
    {
      match: /\/api\/v1\/revisions\/\d+\/co-changes\?/,
      respond: (url) => {
        const found = answers.pairs?.(url) ?? [coChange()];
        return Array.isArray(found)
          ? jsonResponse(200, { items: found, page: 1, pageSize: 20, total: answers.total ?? found.length })
          : found;
      },
    },
    { match: "/api/v1/revisions/5/elements/7", respond: () => jsonResponse(200, elementDetail()) },
    {
      match: /\/elements\/\d+\/dependencies\?/,
      respond: () => jsonResponse(200, { items: [], page: 1, pageSize: 20, total: 0, leftOut: { external: 0 } }),
    },
  ]);
  vi.stubGlobal("fetch", api);
  return api;
}

type Api = ReturnType<typeof stubApi>;
const listed = (api: Api) => api.mock.calls.map(([url]) => url).filter((url) => url.includes("/co-changes?"));
const lastQuery = (api: Api) => new URLSearchParams(listed(api).at(-1)?.split("?")[1]);

function renderPage(queryClient?: QueryClient, search = "") {
  return renderWithProviders(
    <Routes>
      <Route path="/repositories/:id/co-changes" element={<RepositoryCoChanges />} />
    </Routes>,
    { route: `/repositories/3/co-changes${search}`, queryClient },
  );
}

const table = () => screen.findByRole("table", { name: "Change together" });
const rowOf = async (path: string) => (await within(await table()).findByText(named(path))).closest("tr") as HTMLElement;
/** A path is written name by name, so it is found by the text of the element that holds it whole. */
const named = (path: string) => (_: string, element: Element | null) =>
  element?.tagName === "SPAN" && element.getAttribute("dir") === "ltr" && element.textContent === path;
const CART = "src/main/kotlin/shop/cart/Cart.kt";
const WEB = "web/src/cart.ts";
/** A link's name, however the names of the path are put together: each stands in an element of its own. */
const link = (path: string) => new RegExp(`^${path.replaceAll("/", " ?/ ?")}$`);
const pressed = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed");

describe("Change together page", () => {
  beforeEach(() => signInAsUser());

  afterEach(async () => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  test("lists the hidden links first, each share with its numbers, and the lift", async () => {
    const api = stubApi();
    renderPage();

    const row = await rowOf(CART);
    const cells = within(row).getAllByRole("cell");
    expect(cells[1]).toHaveTextContent(WEB);
    expect(cells[2]).toHaveTextContent("8");
    expect(cells[3]).toHaveTextContent(/^8 of 10 \(80%\)$/);
    expect(cells[4]).toHaveTextContent(/^8 of 20 \(40%\)$/);
    // 8 shared × 200 counted ÷ (10 × 20).
    await waitFor(() => expect(cells[5]).toHaveTextContent(/^×8\.0$/));
    expect(cells[6]).toHaveTextContent("nothing found");
    expect(cells).toHaveLength(7);

    expect(lastQuery(api).getAll("dependency")).toEqual(["NONE"]);
    expect(lastQuery(api).getAll("setAside")).toEqual(["NONE"]);
    expect(lastQuery(api).has("q")).toBe(false);
    expect(lastQuery(api).has("sort")).toBe(false);
    expect(pressed("Hidden links")).toBe("true");
    expect(screen.getByText(/^Files that changed together although both were read/)).toBeInTheDocument();
    expect(screen.getByText(/Pairs that the code joins or may join are left out/)).toBeInTheDocument();
    expect(screen.getByText(/Pairs with test code, documents, translations or generated files are left out\./)).toBeInTheDocument();
    expect(screen.getByText(/Commits counted: 200\./)).toHaveTextContent(
      "Left out because they changed more than 50 files: 3. A pair is listed from 5 shared commits on, so a missing pair is not proof that there is no link. The strongest come first, by the smaller of the two shares.",
    );
    expect(screen.queryByText(/the weakest were left out/)).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("navigation", { name: "Repository pages" })).getByRole("link", { name: "Change together" }),
    ).toHaveAttribute("aria-current", "page");
  });

  test("switches between the views, each with its query and its line", async () => {
    const api = stubApi();
    renderPage();
    await rowOf(CART);
    const views = within(screen.getByRole("group", { name: "Views" }));

    await userEvent.click(views.getByRole("button", { name: "With unread files" }));
    await waitFor(() => expect(lastQuery(api).getAll("dependency")).toEqual(["UNKNOWN"]));
    expect(lastQuery(api).getAll("setAside")).toEqual(["NONE"]);
    expect(pressed("With unread files")).toBe("true");
    expect(screen.getByText(/^Pairs for which it cannot be told/)).toBeInTheDocument();
    expect(screen.getByText(/so are those between which nothing was found\./)).toBeInTheDocument();

    await userEvent.click(views.getByRole("button", { name: "All pairs" }));
    await waitFor(() => expect(lastQuery(api).has("dependency")).toBe(false));
    expect(lastQuery(api).has("setAside")).toBe(false);
    expect(screen.getByText(/^Every pair of files/)).toBeInTheDocument();
    expect(screen.queryByText(/left out\.|are listed, by/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show everything" })).not.toBeInTheDocument();

    await userEvent.click(views.getByRole("button", { name: "Hidden links" }));
    await waitFor(() => expect(lastQuery(api).getAll("dependency")).toEqual(["NONE"]));
  });

  test("shows everything that a view leaves out", async () => {
    const api = stubApi();
    renderPage();
    await rowOf(CART);

    await userEvent.click(screen.getByRole("button", { name: "Show everything" }));

    await waitFor(() => expect(lastQuery(api).has("dependency")).toBe(false));
    expect(lastQuery(api).has("setAside")).toBe(false);
    expect(pressed("All pairs")).toBe("true");
  });

  test("shows only the pairs set aside too where nothing else is left out", async () => {
    localStorage.setItem("aleph.viewSettings.coChanges.filter.dependency", "[]");
    const api = stubApi();
    renderPage();
    await rowOf(CART);
    // No view asks this, so none is pressed and none speaks.
    expect(screen.queryByText(/^Every pair|^Files that changed|^Pairs for which/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Show them" }));

    await waitFor(() => expect(lastQuery(api).has("setAside")).toBe(false));
  });

  test("filters by path, by what is between them and by why set aside", async () => {
    const api = stubApi();
    renderPage();
    await rowOf(CART);
    await userEvent.click(screen.getByRole("button", { name: /^Filters/ }));

    await userEvent.type(screen.getByRole("textbox", { name: "Path" }), "cart");
    await waitFor(() => expect(lastQuery(api).get("q")).toBe("cart"));
    expect(screen.getByText(/Only pairs with “cart” in a path are listed\./)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("combobox", { name: "Between them" }));
    await userEvent.click(screen.getByRole("option", { name: "joined" }));
    await waitFor(() => expect(lastQuery(api).getAll("dependency")).toEqual(["NONE", "SURE"]));
    expect(screen.getByText(/what the code has between them: nothing found, joined\./)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("combobox", { name: "Set aside" }));
    await userEvent.click(screen.getByRole("option", { name: "Test code" }));
    await waitFor(() => expect(lastQuery(api).getAll("setAside")).toEqual(["NONE", "TEST"]));
    expect(screen.getByText(/by why they are set aside: Not set aside, Test code\./)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Show everything" }));
    await waitFor(() => expect(lastQuery(api).has("q")).toBe(false));
    expect(lastQuery(api).has("dependency")).toBe(false);
    expect(lastQuery(api).has("setAside")).toBe(false);
  });

  test("drops a stored choice that the contract does not have", async () => {
    localStorage.setItem("aleph.viewSettings.coChanges.filter.dependency", '["MAYBE","SURE"]');
    localStorage.setItem("aleph.viewSettings.coChanges.filter.setAside", '["OLD"]');
    const api = stubApi();
    renderPage();
    await rowOf(CART);

    expect(lastQuery(api).getAll("dependency")).toEqual(["SURE"]);
    expect(lastQuery(api).has("setAside")).toBe(false);
  });

  test("says of each pair what the code has between its files and why it is set aside", async () => {
    stubApi({
      pairs: () => [
        coChange({ id: 1, dependency: "SURE", setAside: "TEST", first: { path: "a.kt", changes: 8 } }),
        coChange({ id: 2, dependency: "POSSIBLE", setAside: "DOCUMENT", first: { path: "b.kt", changes: 9 } }),
        coChange({ id: 3, dependency: "UNKNOWN", setAside: "TRANSLATION", first: { path: "c.kt", changes: 10 } }),
        coChange({ id: 4, dependency: "NONE", setAside: "GENERATED", first: { path: "d.kt", changes: 10 } }),
      ],
    });
    renderPage();
    // Where none is set aside, no column says so.
    await rowOf("a.kt");
    expect(screen.queryByRole("columnheader", { name: "Set aside" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "All pairs" }));
    expect(await screen.findByRole("columnheader", { name: "Set aside" })).toBeInTheDocument();

    for (const [path, between, aside] of [
      ["a.kt", "joined", "Test code"],
      ["b.kt", "perhaps", "Document"],
      ["c.kt", "cannot be told", "Translation"],
      ["d.kt", "nothing found", "Generated file"],
    ]) {
      const cells = within(await rowOf(path)).getAllByRole("cell");
      expect(cells[6]).toHaveTextContent(between);
      expect(cells[7]).toHaveTextContent(aside);
    }
    await userEvent.click(screen.getByRole("button", { name: "About Between them" }));
    expect(await screen.findByText(/Cannot be told: one of them was not read, or only in part/)).toBeInTheDocument();
  });

  test("opens a pair into the commits that changed both files", async () => {
    const api = stubApi();
    renderPage();
    const row = await rowOf(CART);
    const opener = within(row).getByRole("button", { name: `Commits that changed ${CART} and ${WEB}` });
    expect(opener).toHaveAttribute("aria-expanded", "false");
    expect(api.mock.calls.some(([url]) => url.includes("/commits?"))).toBe(false);

    await userEvent.click(opener);

    const list = await screen.findByRole("list", { name: `Commits that changed both ${CART} and ${WEB}` });
    expect(list).toHaveTextContent("fix: keep the totals together");
    expect(list).toHaveTextContent("Fix");
    expect(list).toHaveTextContent("89abcdef");
    expect(list).not.toHaveTextContent("89abcdef01");
    expect(api.mock.calls.some(([url]) => url === "/api/v1/revisions/5/co-changes/1/commits?page=1&pageSize=20")).toBe(true);
    expect(opener).toHaveAttribute("aria-expanded", "true");
    expect(document.getElementById(opener.getAttribute("aria-controls") as string)).toContainElement(list);

    await userEvent.click(opener);
    expect(screen.queryByRole("list", { name: /^Commits that changed both/ })).not.toBeInTheDocument();
  });

  test("opens the element of a file that has one", async () => {
    stubApi();
    renderPage();
    const row = await rowOf(CART);
    // A file in a language Aleph does not read has none.
    expect(within(row).queryByRole("link", { name: link(WEB) })).not.toBeInTheDocument();

    const path = within(row).getByRole("link", { name: link(CART) });
    expect(path.getAttribute("href")).toMatch(/^\/repositories\/3\/element\?revision=5&id=\d+$/);
    await userEvent.click(path);

    expect(await screen.findByRole("dialog", { name: "Cart" })).toBeInTheDocument();
  });

  test("writes out what cannot be seen in a path, in the table and in the names of its buttons", async () => {
    stubApi({ pairs: () => [coChange({ first: { path: "src/a\u202ekt.exe", changes: 8 } })] });
    renderPage();

    const elements = await table();
    const opener = await within(elements).findByRole("button", { name: /^Commits that changed/ });
    expect(opener.getAttribute("aria-label")).not.toContain("\u202e");
    expect(opener.getAttribute("aria-label")).toContain("202E");
    expect(elements).not.toHaveTextContent("\u202e");
    expect(elements).toHaveTextContent("202E");
  });

  test("says that the weakest pairs were left out", async () => {
    stubApi({ revision: { history: { state: "COMPLETE", coChanges: { commits: 1200, tooLarge: 0, leftOut: 1500 } } } });
    renderPage();

    expect(await screen.findByText(/the weakest were left out: 1,500\./)).toHaveTextContent("Commits counted: 1,200.");
  });

  test.each([
    ["a history that is not all there", { state: "SHALLOW" as const }, /because the history is not all there.*--unshallow/],
    ["a history read before they were counted", { state: "COMPLETE" as const }, /Index the repository again\.$/],
    ["a revision made before there was a history", undefined, /Index the repository again\.$/],
  ])("says that nothing was counted, which is not none, with %s", async (_, history, words) => {
    stubApi({ revision: { history } });
    renderPage();

    expect(await screen.findByText(words)).toHaveTextContent(/^Files that change together were not counted/);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Views" })).not.toBeInTheDocument();
  });

  test("says of a counted view with no pair that there is none with 5 shared commits", async () => {
    stubApi({ pairs: () => [] });
    renderPage();

    expect(await screen.findByText("No pair with 5 shared commits in this view.")).toBeInTheDocument();
    expect(screen.queryByText(/not counted/)).not.toBeInTheDocument();
  });

  test("says that the pairs could not be read", async () => {
    stubApi({ pairs: () => jsonResponse(500, {}) });
    renderPage();

    expect(await screen.findByText("Failed to load the pairs")).toBeInTheDocument();
    expect(screen.queryByText(/^No pair/)).not.toBeInTheDocument();
  });

  test("claims neither none nor a lift where the revision cannot be read", async () => {
    stubApi({ revisionFails: true });
    renderPage();

    expect(await screen.findByText("Failed to load the pairs")).toBeInTheDocument();
    const cells = within(await rowOf(CART)).getAllByRole("cell");
    expect(cells[5]).toHaveTextContent("—");
    expect(screen.queryByText(/Commits counted/)).not.toBeInTheDocument();
  });

  test("asks for the next page", async () => {
    const api = stubApi({ total: 41 });
    renderPage();
    await rowOf(CART);

    await userEvent.click(screen.getByRole("button", { name: "Next page" }));

    await waitFor(() => expect(lastQuery(api).get("page")).toBe("2"));
  });

  test("closes the panel when the repository was indexed again, and says so", async () => {
    let repository = INDEXED;
    const api = stubApi({ repository: () => repository });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderPage(queryClient);
    await userEvent.click(within(await rowOf(CART)).getByRole("link", { name: link(CART) }));
    await screen.findByRole("dialog", { name: "Cart" });

    repository = REINDEXED;
    await act(() => queryClient.invalidateQueries({ queryKey: ["repositories"] }));

    await waitFor(() => expect(listed(api).at(-1)).toContain("/revisions/6/"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText(/indexed again, so the panel was closed/)).toBeInTheDocument();
  });

  test("speaks Polish", async () => {
    await i18n.changeLanguage("pl");
    stubApi();
    renderPage();

    expect(await screen.findByRole("table", { name: "Zmieniane razem" })).toBeInTheDocument();
    expect(await screen.findByText("8 z 10 (80%)")).toBeInTheDocument();
    expect(await screen.findByText("×8,0")).toBeInTheDocument();
  });
});

describe("Change together page, with the repository's address known", () => {
  beforeEach(() => signInAsUser());

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  test("leads from both files of a pair and from each commit that changed them", async () => {
    stubApi({ repository: () => ({ ...INDEXED, sourceControl }) });
    renderPage();
    const row = await rowOf(CART);
    const repository = "https://github.com/acme/shop";

    for (const path of [CART, WEB]) {
      const open = within(row).getByRole("link", { name: `Open ${path} in github.com/acme/shop` });
      expect(open).toHaveAttribute("href", `${repository}/blob/${currentRevision.commit.id}/${path}`);
      expect(open.closest("button")).toBeNull();
    }

    await userEvent.click(within(row).getByRole("button", { name: `Commits that changed ${CART} and ${WEB}` }));
    const list = await screen.findByRole("list", { name: `Commits that changed both ${CART} and ${WEB}` });
    expect(within(list).getByRole("link", { name: "Open commit 89abcdef in github.com/acme/shop" })).toHaveAttribute(
      "href",
      `${repository}/commit/89abcdef0123456789abcdef0123456789abcdef`,
    );
  });
});

describe("Change together page in a period", () => {
  beforeEach(() => signInAsUser());

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  const counted = (commits: number, items: CoChange[]) => () =>
    jsonResponse(200, {
      items,
      page: 1,
      pageSize: 20,
      total: items.length,
      period: { last: "30d", since: "2023-12-03", until: "2024-01-01", commits },
    });

  test("asks for the period, says how many commits it has, and leaves out what only the whole history has", async () => {
    const api = stubApi({ pairs: counted(6, [coChange()]) });
    renderPage(undefined, "?last=30d");

    const row = await rowOf(CART);

    expect(lastQuery(api).get("last")).toBe("30d");
    expect(screen.getByText(/A pair is listed from 5 shared commits on/)).toHaveTextContent(
      "6 commits in this period. A pair is listed",
    );
    expect(screen.queryByText(/Commits counted/)).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Lift" })).not.toBeInTheDocument();
    expect(within(row).getAllByRole("cell")).toHaveLength(6);
    expect(screen.getByRole("combobox", { name: "Period of history" })).toHaveValue("Last 30 days");

    await userEvent.click(within(row).getByRole("button", { name: /^Commits that changed/ }));
    await waitFor(() =>
      expect(api.mock.calls.map(([url]) => url)).toContainEqual(expect.stringMatching(/commits\?.*last=30d/)),
    );
  });

  test("says that a period has no commit, and leads back to the whole history", async () => {
    const api = stubApi({
      pairs: (url) => (url.includes("last=30d") ? counted(0, [])() : [coChange()]),
    });
    renderPage(undefined, "?last=30d");

    const shown = await table();
    expect(await within(shown).findByText("No commit was written in this period.")).toBeInTheDocument();
    await userEvent.click(within(shown).getByRole("button", { name: "Show the whole history" }));

    await rowOf(CART);
    expect(lastQuery(api).get("last")).toBeNull();
    expect(screen.getByRole("columnheader", { name: "Lift" })).toBeInTheDocument();
  });

  test("says that a history is too large for a period", async () => {
    stubApi({ pairs: () => jsonResponse(400, { type: "urn:aleph:problem:period-too-slow" }) });
    renderPage(undefined, "?last=30d");

    expect(
      await screen.findByText("This history is too large to count a period when asked. Choose the whole history."),
    ).toBeInTheDocument();
  });

  test("shows nothing of the whole history beside a refusal of the period", async () => {
    stubApi({ pairs: () => jsonResponse(400, { type: "urn:aleph:problem:period-too-slow" }) });
    renderPage(undefined, "?last=30d");

    await screen.findByText("This history is too large to count a period when asked. Choose the whole history.");

    expect(screen.queryByText(/Commits counted/)).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Lift" })).not.toBeInTheDocument();
  });

  test("goes back to the first page where the period is changed, asking once", async () => {
    const api = stubApi({ total: 40 });
    const user = userEvent.setup();
    renderPage(undefined, "?last=30d");
    await rowOf(CART);
    await user.click(screen.getByRole("button", { name: "2" }));
    await waitFor(() => expect(lastQuery(api).get("page")).toBe("2"));
    const before = listed(api).length;

    await user.click(screen.getByRole("combobox", { name: "Period of history" }));
    await user.click(await screen.findByRole("option", { name: "Last 90 days" }));

    await waitFor(() => expect(lastQuery(api).get("last")).toBe("90d"));
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(
      listed(api)
        .slice(before)
        .map((url) => new URLSearchParams(url.split("?")[1]).get("page")),
    ).toEqual(["1"]);
  });
});
