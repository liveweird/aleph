// The element list with a query. The list without one is `RepositoryElements.test.tsx`.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { QueryClient, focusManager, onlineManager } from "@tanstack/react-query";
import type { ElementSummary } from "../api/elements";
import type { QueryCheck, QueryLeftOut } from "../api/queries";
import { setShownExternal } from "../hooks/useShownExternal";
import {
  currentRevision,
  elementDetail,
  elementMeasures,
  elementSummary,
  indexJob,
  kindList,
  repositoryResponse,
  revisionMeasures,
  revisionResponse,
} from "../test/fixtures";
import { jsonResponse, mockFetch } from "../test/http";
import { act, renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsUser } from "../test/session";
import RepositoryElements from "./RepositoryElements";

vi.mock("../components/QueryEditor", () => import("../test/queryEditorStub"));

const QUERY = "MATCH (f:callable) WHERE NOT EXISTS { (f)<-[:calls]-() } RETURN f";
const OTHER = "MATCH (a:type) RETURN a";
const fragment = (query: string) => `#query=${encodeURIComponent(query)}`;

const clean: QueryCheck = { diagnostics: [], absence: false, measures: [] };
const nothingLeft: QueryLeftOut = { external: 0, test: 0 };

interface Answers {
  check?: (query: string) => QueryCheck | Response;
  /** The rows and what is left out, or an answer of its own. */
  query?: (url: URL, query: string) => { items?: ElementSummary[]; total?: number; leftOut?: QueryLeftOut } | Response;
  revision?: Record<string, unknown>;
}

const FOUND = elementSummary({ measures: elementMeasures() });

function stubApi(answers: Answers = {}) {
  const sent = (init?: RequestInit) => (JSON.parse(String(init?.body)) as { query: string }).query;
  const api = mockFetch([
    {
      match: "/api/v1/repositories/3",
      respond: () => jsonResponse(200, repositoryResponse({ currentRevision, latestJob: indexJob() })),
    },
    {
      match: /\/api\/v1\/revisions\/\d+$/,
      respond: () => jsonResponse(200, revisionResponse({ measures: revisionMeasures(), ...answers.revision })),
    },
    { match: "/api/v1/kinds", respond: () => jsonResponse(200, kindList) },
    {
      match: /\/api\/v1\/revisions\/\d+\/elements\?/,
      respond: () => jsonResponse(200, { items: [], page: 1, pageSize: 20, total: 0 }),
    },
    { match: "/api/v1/revisions/5/elements/7", respond: () => jsonResponse(200, elementDetail()) },
    { match: /\/elements\/\d+\/dependencies\?/, respond: () => jsonResponse(200, { items: [], page: 1, pageSize: 20, total: 0, leftOut: { external: 0 } }) },
    {
      method: "POST",
      match: "/api/v1/query/check",
      respond: (_url, init) => {
        const checked = answers.check?.(sent(init)) ?? clean;
        return checked instanceof Response ? checked : jsonResponse(200, checked);
      },
    },
    {
      method: "POST",
      match: /\/api\/v1\/revisions\/\d+\/query\/elements\?/,
      respond: (url, init) => {
        const found = answers.query?.(new URL(url, "http://aleph"), sent(init)) ?? {};
        if (found instanceof Response) return found;
        const items = found.items ?? [FOUND];
        const total = found.total ?? items.length;
        return jsonResponse(200, { items, page: 1, pageSize: 20, total, leftOut: found.leftOut ?? nothingLeft });
      },
    },
  ]);
  vi.stubGlobal("fetch", api);
  return api;
}

type Api = ReturnType<typeof stubApi>;
const asked = (api: Api) => api.mock.calls.filter(([url]) => url.includes("/query/elements?"));
const lastAsked = (api: Api) => new URLSearchParams(asked(api).at(-1)?.[0].split("?")[1]);
const listed = (api: Api) => api.mock.calls.filter(([url]) => /revisions\/\d+\/elements\?/.test(url));

const refusal = (type: string, status = 400, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ type: `urn:aleph:problem:${type}`, title: "No", status, detail: "the server's words" }), {
    status,
    headers: { "Content-Type": "application/problem+json", ...headers },
  });

/** The address as the router has it, and a way back. */
function Address() {
  const { search, hash } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output aria-label="Address">{search + hash}</output>
      <button type="button" onClick={() => void navigate(-1)}>
        Back
      </button>
    </>
  );
}

// The client's own retrying, not the tests' usual none: what is not retried has to be the page's doing.
function renderPage(
  address = "",
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: 2, retryDelay: 0 } } }),
) {
  return renderWithProviders(
    <Routes>
      <Route
        path="/repositories/:id/elements"
        element={
          <>
            <RepositoryElements />
            <Address />
          </>
        }
      />
    </Routes>,
    { route: `/repositories/3/elements${address}`, queryClient },
  );
}

/** What the live regions of the page hold. */
const announced = () => screen.getAllByRole("status").map((region) => region.textContent).join(" ");
const address = () => screen.getByRole("status", { name: "Address" }).textContent;
const section = () => screen.findByRole("button", { name: "Query" });
const editor = () => screen.findByRole("textbox", { name: "Query" });
const rows = async () => within(await screen.findByRole("table", { name: "Elements" }));
const found = async () => (await rows()).findByRole("link", { name: /Cart/ });
const run = () => screen.getByRole("button", { name: "Run" });

async function write(text: string) {
  const box = await editor();
  await userEvent.clear(box);
  // At once: each letter typed would render the page again.
  await userEvent.click(box);
  await userEvent.paste(text);
}

describe("Elements page with a query", () => {
  beforeEach(() => signInAsUser());

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  test("starts closed, and runs a query that then stands in the fragment and chooses the elements", async () => {
    const api = stubApi();
    renderPage();
    await screen.findByRole("group", { name: "Views" });
    expect(await section()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("textbox", { name: "Query" })).not.toBeInTheDocument();
    await userEvent.click(await section());
    await write(QUERY);
    expect(address()).toBe("");
    await userEvent.click(run());

    await screen.findByText(/The query found 1 element\./);
    expect(address()).toBe(fragment(QUERY));
    expect(await found()).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Views" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Filters" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Only types are listed/)).not.toBeInTheDocument();
    // Both switches off: no test code and no libraries.
    expect(lastAsked(api).get("test")).toBe("false");
    expect(lastAsked(api).get("external")).toBe("false");
    expect(lastAsked(api).get("sort")).toBe("-fanIn");
    expect(asked(api).at(-1)?.[1]?.method).toBe("POST");
    expect(JSON.parse(String(asked(api).at(-1)?.[1]?.body))).toEqual({ query: QUERY });

    // A step that Back returns from, with the list as it was.
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByRole("group", { name: "Views" })).toBeInTheDocument();
    expect(address()).toBe("");
    expect(await editor()).toHaveValue(QUERY);
  });

  test("says beside an answer that it counts the whole history, while a period is chosen", async () => {
    stubApi();
    renderPage(`?last=30d${fragment(QUERY)}`);
    await found();

    expect(screen.getByText("This counts the whole history; it does not follow the period.")).toBeInTheDocument();
    // The query goes to the other picture with its period.
    expect(screen.getByRole("link", { name: "Show in the graph" })).toHaveAttribute(
      "href",
      `/repositories/3/graph?last=30d${fragment(QUERY)}`,
    );
  });

  test("opens with the query of the address, in an open section and in the editor", async () => {
    const api = stubApi();
    renderPage(fragment(QUERY));
    expect(await editor()).toHaveValue(QUERY);
    expect(await section()).toHaveAttribute("aria-expanded", "true");
    expect(await found()).toBeInTheDocument();
    expect(listed(api)).toHaveLength(0);
  });

  test("keeps the fragment while it takes a view out of the address", async () => {
    stubApi();
    renderPage(`?view=hardest${fragment(QUERY)}`);
    await found();
    await waitFor(() => expect(address()).toBe(fragment(QUERY)));
    expect(screen.getByText(/The query found 1 element\./)).toBeInTheDocument();
  });

  test("clears to the list, by Clear and by running a blank text, and keeps the section open", async () => {
    stubApi();
    renderPage(fragment(QUERY));
    await found();
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(await screen.findByRole("group", { name: "Views" })).toBeInTheDocument();
    expect(address()).toBe("");
    expect(await editor()).toHaveValue("");

    await write(OTHER);
    await userEvent.click(run());
    await found();
    await userEvent.clear(await editor());
    await userEvent.click(run());
    expect(await screen.findByRole("group", { name: "Views" })).toBeInTheDocument();
    expect(address()).toBe("");
  });

  test("keeps the text being written for the repository", async () => {
    stubApi();
    const first = renderPage();
    await userEvent.click(await section());
    await write("MATCH (half");
    await userEvent.click(await section());
    await userEvent.click(await section());
    expect(await editor()).toHaveValue("MATCH (half");
    first.unmount();
    renderPage();
    await userEvent.click(await section());
    expect(await editor()).toHaveValue("MATCH (half");
  });

  test("shows test code and libraries on request, saying how many of the answer each leaves out", async () => {
    const api = stubApi({
      query: (url) => ({
        leftOut: { test: url.searchParams.has("test") ? 3 : 0, external: url.searchParams.has("external") ? 1200 : 0 },
      }),
    });
    renderPage(fragment(QUERY));
    await found();
    const test = await screen.findByRole("switch", { name: "Test code" });
    expect(test).not.toBeChecked();
    expect(screen.getByText("Left out of the answer: 3")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Libraries" })).toHaveAccessibleDescription("Left out of the answer: 1,200");
    await userEvent.click(test);
    await waitFor(() => expect(lastAsked(api).has("test")).toBe(false));
    await userEvent.click(screen.getByRole("switch", { name: "Libraries" }));
    await waitFor(() => expect(lastAsked(api).has("external")).toBe(false));
    await waitFor(() => expect(screen.queryByText(/Left out of the answer/)).not.toBeInTheDocument());
    expect(localStorage.getItem("aleph.viewSettings.query.test")).toBe("true");
  });

  test("shows libraries in the filtered list too, once they are switched on over the query", async () => {
    const api = stubApi();
    renderPage(fragment(QUERY));
    await found();
    await userEvent.click(screen.getByRole("switch", { name: "Libraries" }));
    await waitFor(() => expect(lastAsked(api).has("external")).toBe(false));
    await waitFor(() => expect(address()).toBe(`?external=on${fragment(QUERY)}`));

    await userEvent.click(screen.getByRole("button", { name: "Clear" }));

    await screen.findByRole("group", { name: "Views" });
    await waitFor(() => expect(address()).toBe("?external=on"));
    await waitFor(() => expect(listed(api)).not.toHaveLength(0));
    expect(listed(api).at(-1)![0]).not.toContain("external");
    expect(screen.queryByText(/Only elements declared/)).not.toBeInTheDocument();
  });

  test("goes back to the first page when libraries are switched from elsewhere, asking once", async () => {
    const api = stubApi({ query: () => ({ total: 45 }) });
    renderPage(fragment(QUERY));
    await found();
    await userEvent.click(screen.getByRole("button", { name: "2" }));
    await waitFor(() => expect(lastAsked(api).get("page")).toBe("2"));
    const before = asked(api).length;

    act(() => setShownExternal(true));

    await waitFor(() => expect(asked(api).length).toBeGreaterThan(before));
    await found();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByRole("switch", { name: "Libraries" })).toBeChecked();
    const pages = asked(api).slice(before).map(([url]) => new URLSearchParams(url.split("?")[1]).get("page"));
    expect(pages).toEqual(["1"]);
  });

  test("says in the address that libraries are shown, once what the address asked for is taken out of it", async () => {
    setShownExternal(true);
    stubApi();
    renderPage("?q=Cart&view=hardest");

    await waitFor(() => expect(address()).toBe("?external=on"));
    await screen.findByRole("group", { name: "Views" });
    expect(localStorage.getItem("aleph.viewSettings.elements.filter.name")).toBe(JSON.stringify("Cart"));
  });

  test("says how many were found, and leads to the same query on the graph", async () => {
    stubApi({ query: () => ({ total: 1045 }) });
    renderPage(fragment(QUERY));
    expect(await screen.findByText(/The query found 1,045 elements\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Show in the graph" })).toHaveAttribute(
      "href",
      `/repositories/3/graph${fragment(QUERY)}`,
    );
  });

  test("offers what the switches hide where nothing else is left, and says where there is nothing at all", async () => {
    const api = stubApi({
      query: (url, query) =>
        query === OTHER
          ? { items: [] }
          : url.searchParams.has("test")
            ? { items: [], leftOut: { test: 2, external: 0 } }
            : {},
    });
    const first = renderPage(fragment(QUERY));
    // On the screen in the table, and once more where it is announced.
    expect(await (await rows()).findByText(/all that the query found is test code or libraries/)).toBeInTheDocument();
    expect(announced()).toContain("all that the query found is test code or libraries");
    await userEvent.click(screen.getByRole("button", { name: "Show them" }));
    expect(await found()).toBeInTheDocument();
    expect(lastAsked(api).has("test")).toBe(false);
    expect(lastAsked(api).get("external")).toBe("false");
    first.unmount();
    renderPage(fragment(OTHER));
    expect(await (await rows()).findByText("The query found no element.")).toBeInTheDocument();
    expect(announced()).toContain("The query found no element.");
  });

  test("sorts and pages as the list does, asking once for each change", async () => {
    const api = stubApi({ query: () => ({ total: 45 }) });
    renderPage(fragment(QUERY));
    await found();
    await userEvent.click(screen.getByRole("button", { name: "2" }));
    await waitFor(() => expect(lastAsked(api).get("page")).toBe("2"));
    const before = asked(api).length;
    await userEvent.click((await rows()).getByRole("button", { name: "Name" }));
    await waitFor(() => expect(lastAsked(api).get("sort")).toBe("name"));
    expect(lastAsked(api).get("page")).toBe("1");
    await userEvent.click(screen.getByRole("button", { name: "2" }));
    await waitFor(() => expect(lastAsked(api).get("page")).toBe("2"));
    await userEvent.click(screen.getByRole("switch", { name: "Test code" }));
    await waitFor(() => expect(lastAsked(api).has("test")).toBe(false));
    // The sort, the second page and the switch: no page was asked for twice over.
    expect(asked(api)).toHaveLength(before + 3);
  });

  test("opens an element from the answer", async () => {
    stubApi();
    renderPage(fragment(QUERY));
    await userEvent.click(await found());
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  test("does not ask to index again for numbers where only data was read", async () => {
    stubApi({
      check: () => ({ ...clean, measures: ["FAN", "COMPLEXITY"] }),
      revision: { measures: revisionMeasures({ noCode: true, fanCounted: false, complexity: undefined }) },
    });
    renderPage(fragment(QUERY));

    expect(await screen.findAllByText(/There is nothing to measure here: no file of code was read\./)).not.toHaveLength(0);
    expect(screen.queryByText(/Index again/)).not.toBeInTheDocument();
  });

  test("says of settings keys in an answer about what nothing uses that their use is followed only in part", async () => {
    const key = elementSummary({ kind: "appsettings.key", category: "VALUE" });
    stubApi({ check: () => ({ ...clean, absence: true }), query: () => ({ items: [key] }) });
    renderPage(fragment(QUERY));

    expect(await screen.findByText(/a settings key can be in this answer although something uses it/)).toBeInTheDocument();
  });

  test("says of endpoints in an answer about what nothing calls that they are called from outside", async () => {
    const endpoint = elementSummary({ kind: "spring.endpoint", category: "CALLABLE" });
    stubApi({ check: () => ({ ...clean, absence: true }), query: () => ({ items: [endpoint] }) });
    renderPage(fragment(QUERY));

    expect(await screen.findByText(/An endpoint is called from outside the program/)).toBeInTheDocument();
  });

  test("says of tables in an answer about what nothing joins that code may still use them", async () => {
    const table = elementSummary({ kind: "jakarta.table", category: "VALUE" });
    stubApi({ check: () => ({ ...clean, absence: true }), query: () => ({ items: [table] }) });
    renderPage(fragment(QUERY));

    expect(await screen.findByText(/A table that nothing is found to use can still be read and written by code/)).toBeInTheDocument();
  });

  test("says that none found is not proof that there is none, and how to leave constructors out", async () => {
    const constructor = elementSummary({ kind: "kotlin.constructor", category: "CALLABLE" });
    const tally = { references: 1500, exact: 0, container: 0, candidate: 0, external: 0, prefix: 0, unresolved: 120, notFound: 0 };
    stubApi({
      check: () => ({ ...clean, absence: true }),
      query: () => ({ items: [constructor] }),
      revision: { resolution: { total: { ...revisionResponse().resolution!.total, ...tally }, byKind: [] } },
    });
    renderPage(fragment(QUERY));
    const notice = await screen.findByText(/no such dependency was found/);
    expect(notice).toHaveTextContent("120 of 1,500 references in this revision could not be resolved");
    expect(notice).toHaveTextContent("through a framework, or of an overloaded function");
    await waitFor(() => expect(notice).toHaveTextContent("(f:kotlin.function) leaves them out."));
  });

  test("says of how many files nothing could be found, where their references were not read", async () => {
    const files = { indexed: 12, syntaxErrors: 0, skipped: 0, noLanguage: 0, withoutReferences: 5 };
    stubApi({ check: () => ({ ...clean, absence: true }), revision: { files } });
    renderPage(fragment(QUERY));
    const notice = await screen.findByText(/no such dependency was found/);
    expect(notice).toHaveTextContent("Dependencies are missing from indexed files whose references were not read: 5.");
  });

  test("says it without the numbers where the references were not bound", async () => {
    stubApi({ check: () => ({ ...clean, absence: true }), revision: { resolution: undefined } });
    renderPage(fragment(QUERY));
    const notice = await screen.findByText(/no such dependency was found/);
    expect(notice).not.toHaveTextContent("references in this revision");
    expect(notice).not.toHaveTextContent("kotlin.function");
  });

  test("says nothing of what was not found where the answer shows no element", async () => {
    stubApi({
      check: () => ({ ...clean, absence: true }),
      query: (_url, query) => (query === OTHER ? refusal("query-too-slow") : { items: [] }),
    });
    const first = renderPage(fragment(QUERY));
    await (await rows()).findByText("The query found no element.");
    expect(screen.queryByText(/no such dependency was found/)).not.toBeInTheDocument();
    first.unmount();
    renderPage(fragment(OTHER));
    await screen.findByText(/took too long/);
    expect(screen.queryByText(/no such dependency was found/)).not.toBeInTheDocument();
  });

  test("says which measures the query reads that the revision does not have", async () => {
    stubApi({
      check: () => ({ ...clean, measures: ["COMPLEXITY", "FAN", "CHANGES", "REACH"] }),
      revision: {
        measures: undefined,
        history: { state: "SHALLOW" },
      },
    });
    renderPage(fragment(QUERY));
    expect(await screen.findByText(/nothing by cognitive or hotspot\. Index again\./)).toBeInTheDocument();
    expect(screen.getByText(/nothing by fanIn or fanOut\. Index again\./)).toBeInTheDocument();
    // Another index of the same clone would end the same way: what is missing is said instead.
    expect(screen.getByText(/nothing by changes, recentChanges or hotspot\./)).not.toHaveTextContent(/Index again\.$/);
    expect(screen.getByText(/nothing by reaching or recentReaching\./)).toBeInTheDocument();
  });

  test("asks for no new index where none would measure anything", async () => {
    const files = { indexed: 0, syntaxErrors: 0, skipped: 0, noLanguage: 40, withoutReferences: 0 };
    stubApi({ check: () => ({ ...clean, measures: ["COMPLEXITY"] }), revision: { measures: undefined, files } });
    renderPage(fragment(QUERY));
    expect(await screen.findByText(/nothing by cognitive or hotspot\./)).toHaveTextContent("no file was read");
  });

  test("says nothing of a measure the revision has", async () => {
    stubApi({ check: () => ({ ...clean, measures: ["COMPLEXITY", "FAN"] }) });
    renderPage(fragment(QUERY));
    await found();
    expect(screen.queryByText(/the query can find nothing/)).not.toBeInTheDocument();
  });

  test("says that the notes on an answer may be missing where the query could not be checked", async () => {
    stubApi({ check: () => jsonResponse(500, { title: "Server error", status: 500 }) });
    renderPage(fragment(QUERY));
    await found();
    await waitFor(() => expect(screen.getAllByText(/could not be checked/).length).toBeGreaterThan(0));
  });

  test.each([
    ["query-invalid", /has a fault, so it was not run/],
    ["query-too-broad", /matches more than an answer can hold/],
    ["query-too-slow", /took too long and was stopped/],
  ])("words the refusal %s, never retries it, and asks anew when it is run again", async (type, words) => {
    let refused = true;
    const api = stubApi({ query: () => (refused ? refusal(type) : {}) });
    renderPage(fragment(QUERY));
    expect(await screen.findByText(words)).toBeInTheDocument();
    expect(screen.queryByText(/server's words/)).not.toBeInTheDocument();
    // No count and no rows. Where the query is wrong in itself, no control of the view either.
    expect(announced()).not.toContain("The query found");
    expect(screen.queryByRole("link", { name: /Cart/ })).not.toBeInTheDocument();
    if (type === "query-invalid") {
      expect(screen.queryByRole("switch")).not.toBeInTheDocument();
      expect(screen.queryByRole("table")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "1" })).not.toBeInTheDocument();
    } else {
      expect(screen.getAllByRole("switch")).toHaveLength(2);
      // The headers alone, with no row that would pass for an answer of nothing.
      expect((await rows()).getAllByRole("row")).toHaveLength(1);
      expect(screen.getByRole("button", { name: "1" })).toBeInTheDocument();
      expect(screen.queryByText(/ total$/)).not.toBeInTheDocument();
    }
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(asked(api)).toHaveLength(1);
    focusManager.setFocused(undefined);

    refused = false;
    await userEvent.click(run());
    expect(await found()).toBeInTheDocument();
    expect(asked(api)).toHaveLength(2);
    expect(screen.queryByText(words)).not.toBeInTheDocument();
  });

  test("does not ask again for a refused query that is come back to, until it is run", async () => {
    const api = stubApi({ query: (_url, query) => (query === QUERY ? refusal("query-too-slow") : {}) });
    renderPage(fragment(QUERY));
    await screen.findByText(/took too long/);
    await write(OTHER);
    await userEvent.click(run());
    await found();
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByText(/took too long/)).toBeInTheDocument();
    expect(asked(api)).toHaveLength(2);
  });

  test("waits out a spent budget with Run disabled, then asks again only when run", async () => {
    let spent = true;
    const api = stubApi({ query: () => (spent ? refusal("query-budget-spent", 429, { "Retry-After": "1" }) : {}) });
    renderPage(fragment(QUERY));
    expect(await screen.findByText(/You can run a query again in 1 second\./)).toBeInTheDocument();
    expect(run()).toBeDisabled();
    // The wait is the user's, not the query's: clearing does not end it.
    spent = false;
    expect(await screen.findByText("Your query time is back. Run the query again.", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(run()).toBeEnabled();
    expect(asked(api)).toHaveLength(1);
    await userEvent.click(run());
    expect(await found()).toBeInTheDocument();
    expect(asked(api)).toHaveLength(2);
  });

  test("keeps the wait after the query is cleared", async () => {
    stubApi({ query: () => refusal("query-budget-spent", 429, { "Retry-After": "30" }) });
    renderPage(fragment(QUERY));
    expect(await screen.findByText(/again in 30 seconds/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    await screen.findByRole("group", { name: "Views" });
    expect(run()).toBeDisabled();
  });

  test("says that a query could not be run, without retrying", async () => {
    const api = stubApi({ query: () => jsonResponse(500, { title: "Server error", status: 500 }) });
    renderPage(fragment(QUERY));
    expect(await screen.findByText("Failed to run the query")).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(asked(api)).toHaveLength(1);
  });

  test("takes no query from a fragment that holds none", async () => {
    const api = stubApi();
    renderPage("#query=%E0%A4%A");
    expect(await screen.findByRole("group", { name: "Views" })).toBeInTheDocument();
    expect(await section()).toHaveAttribute("aria-expanded", "false");
    expect(asked(api)).toHaveLength(0);
  });

  test("keeps the rows, the switch and the focus where a change of the view is refused, and asks nothing to return", async () => {
    const api = stubApi({
      query: (url) => (url.searchParams.has("test") ? { total: 45, leftOut: { test: 3, external: 0 } } : refusal("query-too-broad")),
    });
    renderPage(fragment(QUERY));
    await found();
    const tests = screen.getByRole("switch", { name: "Test code" });
    await userEvent.click(tests);
    expect(await screen.findByText(/matches more than an answer can hold.*What is below is the last answer/)).toBeInTheDocument();
    expect(tests).toBeChecked();
    expect(tests).toHaveFocus();
    expect(await found()).toBeInTheDocument();
    expect(screen.getByText("45 total")).toBeInTheDocument();
    // What was said of the answer before is not said of this one.
    expect(announced()).not.toContain("The query found");
    expect(screen.queryByText(/Left out of the answer/)).not.toBeInTheDocument();

    await userEvent.click(tests);
    expect(await screen.findByText(/The query found 45 elements/)).toBeInTheDocument();
    expect(screen.queryByText(/matches more than/)).not.toBeInTheDocument();
    expect(asked(api)).toHaveLength(2);
  });

  test("keeps the controls through a failure and the answer that follows it, with the focus where it was", async () => {
    const api = stubApi({
      query: (url) =>
        url.searchParams.has("test") ? jsonResponse(500, { title: "Server error", status: 500 }) : {},
    });
    renderPage(fragment(QUERY));
    expect(await screen.findByText("Failed to run the query")).toBeInTheDocument();
    const tests = screen.getByRole("switch", { name: "Test code" });
    await userEvent.click(tests);
    expect(await found()).toBeInTheDocument();
    expect(screen.queryByText("Failed to run the query")).not.toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Test code" })).toHaveFocus();
    expect(asked(api)).toHaveLength(2);
  });

  test("announces the count in a region that is there before the answer", async () => {
    const api = stubApi({ query: () => ({ total: 15 }) });
    const answering = api.getMockImplementation()!;
    let send = () => {};
    api.mockImplementation((url, init) =>
      url.includes("/query/elements?")
        ? new Promise<Response>((resolve) => (send = () => resolve(answering(url, init))))
        : answering(url, init),
    );
    renderPage(fragment(QUERY));
    await waitFor(() => expect(asked(api)).toHaveLength(1));
    const before = screen.getAllByRole("status");
    send();
    const said = await screen.findByText(/The query found 15 elements\./);
    expect(before).toContain(said.closest('[role="status"]'));
  });

  test("sends the focus to the editor on Run and on Clear, and leaves no wish behind", async () => {
    stubApi();
    renderPage(fragment(QUERY));
    await found();
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    await screen.findByRole("group", { name: "Views" });
    await waitFor(async () => expect(await editor()).toHaveFocus());

    await write(OTHER);
    await userEvent.click(run());
    await found();
    await waitFor(async () => expect(await editor()).toHaveFocus());
    // The query that is applied already is run: no new step, and the focus goes all the same.
    await userEvent.click(run());
    await waitFor(async () => expect(await editor()).toHaveFocus());

    await userEvent.click(await section());
    await userEvent.click(await section());
    expect(await editor()).not.toHaveFocus();
  });

  test("keeps an answer for an hour after it is left, so that coming back costs nothing", async () => {
    const api = stubApi();
    const queryClient = new QueryClient();
    const view = renderPage(fragment(QUERY), queryClient);
    await found();
    const kept = () => queryClient.getQueryCache().findAll({ queryKey: ["query-answer"] });
    vi.useFakeTimers();
    try {
      view.unmount();
      vi.advanceTimersByTime(59 * 60_000);
      expect(kept()).toHaveLength(1);
      vi.advanceTimersByTime(2 * 60_000);
      expect(kept()).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
    expect(asked(api)).toHaveLength(1);
  });
});
