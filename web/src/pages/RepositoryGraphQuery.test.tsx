// The graph with a query. The graph without one is `RepositoryGraph.test.tsx`.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { QueryClient } from "@tanstack/react-query";
import type { QueryCheck, QueryGraph } from "../api/queries";
import { elementMeasures, repositoryResponse, revisionMeasures, revisionResponse } from "../test/fixtures";
import {
  elementDetail,
  graphNode,
  graphResponse,
  indexJob,
  kindList,
  revisionSummary,
} from "../test/graphApi";
import { jsonResponse, mockFetch } from "../test/http";
import { fireEvent, renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsUser } from "../test/session";
import RepositoryGraph from "./RepositoryGraph";

vi.mock("@xyflow/react", () => import("../test/reactFlowStub"));
vi.mock("../components/QueryEditor", () => import("../test/queryEditorStub"));
vi.mock("../components/ElementDrawer", () => ({
  default: ({ elementId }: { elementId: number }) => <div role="dialog" aria-label={`element ${elementId}`} />,
}));

const QUERY = "MATCH (a:type)-[:depends]->(b:type), (b)-[:depends]->(a) RETURN a, b";
const fragment = (query: string) => `#query=${encodeURIComponent(query)}`;
const clean: QueryCheck = { diagnostics: [], absence: false, measures: [] };

const type = (id: number, name: string, over: Partial<QueryGraph["nodes"][number]> = {}) =>
  graphNode(id, {
    name,
    qualifiedName: `app.${name}`,
    kind: "kotlin.class",
    category: "TYPE",
    parent: { id: 100 + id, name: `${name}.kt` },
    ...over,
  });
const method = (id: number, name: string, of: { id: number; name: string }) =>
  graphNode(id, { name, qualifiedName: `app.${of.name}.${name}`, kind: "kotlin.method", category: "CALLABLE", parent: of });

const counts = (certainty: "EXACT" | "CANDIDATE" = "EXACT") => [{ category: "CALL" as const, certainty, count: 2 }];

function answer(over: Partial<QueryGraph> = {}): QueryGraph {
  const nodes = over.nodes ?? [type(1, "Order"), type(2, "Item")];
  return {
    nodes,
    edges: [
      { sourceId: 1, targetId: 2, counts: counts() },
      { sourceId: 2, targetId: 1, counts: counts() },
    ],
    totalNodes: nodes.length,
    truncated: false,
    edgesTruncated: false,
    edgesCounted: true,
    leftOut: { external: 0, test: 0 },
    references: 0,
    unresolved: 0,
    ...over,
  };
}

interface Answers {
  check?: QueryCheck | Response;
  graph?: (url: URL, query: string) => QueryGraph | Response;
  revision?: Record<string, unknown>;
}

function stubApi(answers: Answers = {}) {
  const sent = (init?: RequestInit) => (JSON.parse(String(init?.body)) as { query: string }).query;
  const api = mockFetch([
    {
      match: "/api/v1/repositories/3",
      respond: () =>
        jsonResponse(200, repositoryResponse({ currentRevision: revisionSummary(8), latestJob: indexJob({ status: "SUCCEEDED" }) })),
    },
    { match: "/api/v1/kinds", respond: () => jsonResponse(200, kindList()) },
    {
      match: /\/api\/v1\/revisions\/\d+$/,
      respond: () => jsonResponse(200, revisionResponse({ id: 8, measures: revisionMeasures(), ...answers.revision })),
    },
    { match: /\/api\/v1\/revisions\/8\/graph\?/, respond: () => jsonResponse(200, graphResponse({ nodes: [graphNode(5, { name: "app.http" })] })) },
    { match: /\/api\/v1\/revisions\/8\/elements\/\d+$/, respond: () => jsonResponse(200, elementDetail(1, { name: "Order", category: "TYPE" })) },
    {
      method: "POST",
      match: "/api/v1/query/check",
      respond: () => (answers.check instanceof Response ? answers.check : jsonResponse(200, answers.check ?? clean)),
    },
    {
      method: "POST",
      match: /\/api\/v1\/revisions\/8\/query\/graph\?/,
      respond: (url, init) => {
        const found = answers.graph?.(new URL(url, "http://aleph"), sent(init)) ?? answer();
        return found instanceof Response ? found : jsonResponse(200, found);
      },
    },
  ]);
  vi.stubGlobal("fetch", api);
  return api;
}

const asked = (api: ReturnType<typeof stubApi>) => api.mock.calls.filter(([url]) => url.includes("/query/graph?"));
const lastAsked = (api: ReturnType<typeof stubApi>) => new URLSearchParams(asked(api).at(-1)?.[0].split("?")[1]);

const refusal = (type: string, status = 400, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ type: `urn:aleph:problem:${type}`, title: "No", status, detail: "the server's words" }), {
    status,
    headers: { "Content-Type": "application/problem+json", ...headers },
  });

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

function renderPage(address = fragment(QUERY)) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 2, retryDelay: 0 } } });
  return renderWithProviders(
    <Routes>
      <Route
        path="/repositories/:id/graph"
        element={
          <>
            <RepositoryGraph />
            <Address />
          </>
        }
      />
    </Routes>,
    { route: `/repositories/3/graph${address}`, queryClient },
  );
}

/** What the live regions of the page hold. */
const announced = () => screen.getAllByRole("status").map((region) => region.textContent).join(" ");
const address = () => screen.getByRole("status", { name: "Address" }).textContent;
const node = (name: string) => screen.findByRole("button", { name: new RegExp(`^${name.replaceAll(".", "\\.")} `) });
const notes = () => screen.findByRole("region", { name: "What this picture leaves out" });
const frames = () => [...document.querySelectorAll("[data-frame]")].map((frame) => frame.textContent);
const editor = () => screen.findByRole("textbox", { name: "Query" });

describe("Graph page with a query", () => {
  beforeEach(() => signInAsUser());

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  test("says in the address of a query that libraries are shown, and keeps the query", async () => {
    stubApi();
    renderPage();
    await node("Order");
    await userEvent.click(screen.getByRole("button", { name: /^Filters/ }));

    await userEvent.click(screen.getByRole("switch", { name: "Libraries" }));
    await waitFor(() => expect(address()).toBe(`?external=on${fragment(QUERY)}`));
    await userEvent.click(screen.getByRole("switch", { name: "Libraries" }));
    await waitFor(() => expect(address()).toBe(fragment(QUERY)));
  });

  test("draws what the query returns, says how many, and has no scope or level", async () => {
    const api = stubApi({ graph: () => answer({ references: 1500, unresolved: 120 }) });
    renderPage();
    expect(await node("Order")).toBeInTheDocument();
    expect(await node("Item")).toBeInTheDocument();
    expect(screen.getByText("The query found 2 elements.")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Scope" })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Files" })).not.toBeInTheDocument();
    expect(await editor()).toHaveValue(QUERY);
    expect(screen.getByRole("link", { name: "Show in the list" })).toHaveAttribute(
      "href",
      `/repositories/3/elements${fragment(QUERY)}`,
    );
    expect(address()).toBe(fragment(QUERY));
    expect(lastAsked(api).toString().split("&").sort()).toEqual([
      "certainty=CONTAINER",
      "certainty=EXACT",
      "external=false",
      "limit=300",
      "test=false",
    ]);
    expect(asked(api).at(-1)?.[1]?.method).toBe("POST");
    expect(await notes()).toHaveTextContent("Unresolved: 120 of 1,500 references in this revision. No line stands for them.");
    // A file named after the one type in it frames nothing.
    expect(frames()).toEqual([]);
  });

  test("frames what holds others of the answer with them, and says how their lines overlap", async () => {
    const order = { id: 1, name: "Order" };
    stubApi({
      graph: () =>
        answer({
          nodes: [type(1, "Order"), method(3, "price", order), method(4, "total", order)],
          edges: [{ sourceId: 3, targetId: 1, counts: counts() }],
        }),
    });
    renderPage();
    await node("price");
    expect(frames()).toEqual(["Order"]);
    expect(await notes()).toHaveTextContent("A line counts what is inside its ends");
  });

  test("says what of the answer is not drawn, and why there may be no line", async () => {
    const api = stubApi({
      graph: (url) =>
        answer({
          totalNodes: 900,
          truncated: true,
          edges: [],
          edgesCounted: false,
          leftOut: url.searchParams.has("test") ? { test: 3, external: 2 } : { test: 0, external: 0 },
        }),
    });
    renderPage();
    const said = await notes();
    expect(screen.getByText("The query found 900 elements.")).toBeInTheDocument();
    expect(said).toHaveTextContent("Only the 2 most connected of them are drawn.");
    expect(said).toHaveTextContent("could not be counted in the time there is");
    expect(said).not.toHaveTextContent("No dependency between these elements.");
    expect(said).toHaveTextContent("Left out of the answer: 3 as test code, 2 as libraries.");
    await userEvent.click(within(said).getByRole("button", { name: "Show libraries and test code" }));
    await waitFor(() => expect(lastAsked(api).has("test")).toBe(false));
    expect(lastAsked(api).has("external")).toBe(false);
    // The switches are the list's, so that both pages show the same elements.
    expect(localStorage.getItem("aleph.viewSettings.query.test")).toBe("true");
  });

  test.each([
    [{ test: 3, external: 0 }, "Left out of the answer as test code: 3.", "Show test code", "test", "external"],
    [{ test: 0, external: 4 }, "Left out of the answer as libraries: 4.", "Show libraries", "external", "test"],
  ])("offers back what is left out and nothing more, %j", async (leftOut, words, offer, named, other) => {
    const api = stubApi({ graph: () => answer({ leftOut }) });
    renderPage();
    const said = await notes();
    expect(said).toHaveTextContent(words);
    await userEvent.click(within(said).getByRole("button", { name: offer }));

    await waitFor(() => expect(lastAsked(api).has(named)).toBe(false));
    expect(lastAsked(api).get(other)).toBe("false");
  });

  test.each([
    [{ test: 2, external: 0 }, "test", "external"],
    [{ test: 0, external: 2 }, "external", "test"],
  ])("shows of an empty picture only what the answer hides, %j", async (leftOut, named, other) => {
    const api = stubApi({
      graph: (url) => (url.searchParams.has(named) ? answer({ nodes: [], edges: [], leftOut }) : answer()),
    });
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Show them" }));

    await node("Order");
    expect(lastAsked(api).has(named)).toBe(false);
    expect(lastAsked(api).get(other)).toBe("false");
  });

  test("says that the lines were cut, and that a dense picture can be narrowed", async () => {
    // One line many times over: how many there are is what counts here, and drawing a thousand would take seconds.
    const edges = Array.from({ length: 1_001 }, () => ({ sourceId: 1, targetId: 2, counts: counts("CANDIDATE") }));
    stubApi({ graph: () => answer({ edges, edgesTruncated: true }) });
    renderPage();
    const said = await notes();
    expect(said).toHaveTextContent("heaviest dependencies are drawn. Narrow the query to see the others.");
    // How a dashed line is read is the legend's.
    expect(said).not.toHaveTextContent("Dashed lines are candidates");
    await userEvent.click(screen.getByRole("button", { name: "Legend" }));
    expect(await screen.findByText(/Dashed lines are candidates/)).toBeInTheDocument();
    expect(screen.getByText(/A line counts what is inside its ends/)).toBeInTheDocument();
    expect(said).toHaveTextContent("A dense picture: narrow the query");
  });

  test("says how dashed lines come about where it also says that none was found", async () => {
    stubApi({
      check: { ...clean, absence: true },
      graph: () => answer({ edges: [{ sourceId: 1, targetId: 2, counts: counts("CANDIDATE") }] }),
    });
    renderPage();
    const said = await notes();
    await waitFor(() => expect(said).toHaveTextContent("no such dependency was found"));
    expect(said).toHaveTextContent("Dashed lines are candidates");
    // Types beside types: nothing of the answer can hold another.
    expect(said).not.toHaveTextContent("A line counts what is inside its ends");
  });

  test("says that lines overlap where one element of the answer may hold another, although nothing says so", async () => {
    const shop = graphNode(3, { name: "shop", qualifiedName: "shop", kind: "jvm.package", category: "NAMESPACE" });
    stubApi({ graph: () => answer({ nodes: [shop, type(1, "Order"), type(2, "Item")] }) });
    renderPage();
    expect(await notes()).toHaveTextContent("A line counts what is inside its ends");
  });

  test("says that there is no line between these, or none left by the filters", async () => {
    const api = stubApi({ graph: () => answer({ edges: [] }) });
    renderPage();
    expect(await notes()).toHaveTextContent("No certain dependency between these elements. Candidates are switched off");
    expect(lastAsked(api).getAll("certainty")).toEqual(["EXACT", "CONTAINER"]);
    await userEvent.click(screen.getByRole("button", { name: /^Filters/ }));
    await userEvent.click(screen.getByRole("checkbox", { name: "candidate" }));
    await waitFor(async () => expect(await notes()).toHaveTextContent("No dependency between these elements."));
    expect(lastAsked(api).getAll("certainty")).toEqual([]);
    await userEvent.click(screen.getByRole("checkbox", { name: "exact" }));
    await waitFor(async () => expect(await notes()).toHaveTextContent("No dependency is left after the filters"));
  });

  test("draws candidates at once where the query asks for them", async () => {
    localStorage.setItem("aleph.viewSettings.query.hiddenCertainties", '["CANDIDATE"]');
    const api = stubApi();
    renderPage(fragment("MATCH (a:type)-[:calls {certainty: 'any'}]->(b:type) RETURN a, b"));
    await node("Order");
    expect(asked(api)).toHaveLength(1);
    expect(lastAsked(api).getAll("certainty")).toEqual([]);
  });

  test("asks nothing while a whole list of filters is off, and offers the way back", async () => {
    localStorage.setItem("aleph.viewSettings.query.hiddenCertainties", '["EXACT","CONTAINER","CANDIDATE"]');
    const api = stubApi();
    renderPage();
    expect(await screen.findByText("Every certainty is switched off.")).toBeInTheDocument();
    expect(asked(api)).toHaveLength(0);
    await userEvent.click(screen.getByRole("button", { name: "Back to the default filters" }));
    expect(await node("Order")).toBeInTheDocument();
  });

  test("says that none found is not proof, and that a measure is missing, in the picture's notes", async () => {
    stubApi({
      check: { ...clean, absence: true, measures: ["COMPLEXITY"] },
      graph: () => answer({ edges: [], references: 10, unresolved: 1 }),
      revision: { measures: undefined },
    });
    renderPage();
    const said = await notes();
    await waitFor(() => expect(said).toHaveTextContent("no such dependency was found"));
    expect(said).toHaveTextContent("nothing by cognitive or hotspot. Index again.");
    // The numbers of the unresolved references are said once.
    expect(said).not.toHaveTextContent("No line stands for them.");
  });

  test("says once of how many files the dependencies are missing, and does not say that there are none", async () => {
    const files = { indexed: 12, syntaxErrors: 0, skipped: 0, noLanguage: 0, withoutReferences: 5 };
    stubApi({
      check: { ...clean, absence: true },
      graph: () => answer({ edges: [], references: 10, unresolved: 1 }),
      revision: { files },
    });
    renderPage();
    const said = await notes();
    await waitFor(() => expect(said).toHaveTextContent("no such dependency was found"));
    expect(said.textContent?.match(/Dependencies are missing/g)).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: /^Filters/ }));
    await userEvent.click(screen.getByRole("checkbox", { name: "candidate" }));
    await waitFor(async () => expect(await notes()).toHaveTextContent("No dependency between these elements was found."));
  });

  test("says that dependencies were not computed, and that the check failed", async () => {
    stubApi({
      check: jsonResponse(500, { title: "Server error", status: 500 }),
      graph: () => answer({ edges: [] }),
      revision: { dependencies: undefined, files: { indexed: 3, syntaxErrors: 0, skipped: 0, noLanguage: 0, withoutReferences: 2 } },
    });
    renderPage();
    const said = await notes();
    await waitFor(() => expect(said).toHaveTextContent("Dependencies were not computed"));
    await waitFor(() => expect(said).toHaveTextContent("could not be checked"));
  });

  test("shows the empty answer, with what the switches hide on offer", async () => {
    const api = stubApi({
      graph: (url) =>
        url.searchParams.has("test")
          ? answer({ nodes: [], edges: [], leftOut: { test: 2, external: 0 } })
          : answer({ nodes: [], edges: [] }),
    });
    renderPage();
    expect(await screen.findByText(/all that the query found is test code or libraries/, { selector: "p" })).toBeInTheDocument();
    expect(announced()).toContain("all that the query found is test code or libraries");
    expect(screen.queryByText(/The query found \d/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show them" }));
    expect(await screen.findByText("The query found no element.", { selector: "p" })).toBeInTheDocument();
    expect(announced()).toContain("The query found no element.");
    expect(lastAsked(api).has("test")).toBe(false);
  });

  test("shows of a query that is wrong in itself its explanation and nothing else", async () => {
    const api = stubApi({ graph: () => refusal("query-invalid") });
    renderPage();
    expect(await screen.findByText(/has a fault, so it was not run/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Filters/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Mark" })).not.toBeInTheDocument();
    expect(announced()).not.toContain("The query found");
    expect(screen.queryByRole("region", { name: "What this picture leaves out" })).not.toBeInTheDocument();
    expect(screen.queryByText(/server's words/)).not.toBeInTheDocument();
    expect(await editor()).toHaveValue(QUERY);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(asked(api)).toHaveLength(1);
  });

  test("keeps the filters and the mark where there was never a picture, and draws no empty canvas", async () => {
    const api = stubApi({ graph: () => refusal("query-too-broad") });
    renderPage();
    expect(await screen.findByText(/matches more than an answer can hold/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Filters/ })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Mark" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /^Dependency graph/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("status", { name: /^Loading/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "What this picture leaves out" })).not.toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(asked(api)).toHaveLength(1);
  });

  test("keeps the picture and the focus where a change of the filters fails, and asks nothing to return", async () => {
    const api = stubApi({
      graph: (url) =>
        url.searchParams.getAll("certainty").length === 0 ? jsonResponse(500, { title: "Server error", status: 500 }) : answer(),
    });
    renderPage();
    await node("Order");
    await userEvent.click(screen.getByRole("button", { name: /^Filters/ }));
    const chip = screen.getByRole("checkbox", { name: "candidate" });
    await userEvent.click(chip);
    expect(await screen.findByText("Failed to run the query")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "candidate" })).toHaveFocus();
    expect(await node("Order")).toBeInTheDocument();
    expect(screen.getByText(/What is below is the last answer/)).toBeInTheDocument();
    expect(announced()).not.toContain("The query found");

    await userEvent.click(chip);
    await waitFor(() => expect(screen.queryByText("Failed to run the query")).not.toBeInTheDocument());
    expect(announced()).toContain("The query found 2 elements.");
    expect(asked(api)).toHaveLength(2);
  });

  test("shows that what was hidden is on its way, and keeps the offer where it is refused", async () => {
    let settle: (answer: Response) => void = () => {};
    const api = stubApi({ graph: () => answer({ nodes: [], edges: [], leftOut: { test: 2, external: 0 } }) });
    renderPage();
    const offer = await screen.findByRole("button", { name: "Show them" });
    api.mockImplementationOnce(() => new Promise<Response>((resolve) => (settle = resolve)));
    await userEvent.click(offer);
    expect(await screen.findByRole("status", { name: /^Loading/ })).toBeInTheDocument();
    settle(refusal("query-too-slow"));
    expect(await screen.findByText(/took too long/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show them" })).toHaveFocus();
    expect(screen.queryByRole("status", { name: /^Loading/ })).not.toBeInTheDocument();
  });

  test("waits out a spent budget with Run disabled", async () => {
    stubApi({ graph: () => refusal("query-budget-spent", 429, { "Retry-After": "30" }) });
    renderPage();
    expect(await screen.findByText(/again in 30 seconds/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Run" })).toBeDisabled();
  });

  test("leaves the query to show what is inside an element, and Back returns to it", async () => {
    const order = { id: 1, name: "Order" };
    stubApi({ graph: () => answer({ nodes: [type(1, "Order"), method(3, "price", order)], edges: [] }) });
    renderPage();
    // What holds nothing to draw stays where it is.
    fireEvent.doubleClick(await node("price"));
    expect(address()).toBe(fragment(QUERY));
    fireEvent.doubleClick(await node("Order"));
    await waitFor(() => expect(address()).toBe("?revision=8&level=MEMBER&scope=1"));
    expect(await screen.findByRole("navigation", { name: "Scope" })).toBeInTheDocument();
    // What was written stays in the section, as after Back.
    expect(await editor()).toHaveValue(QUERY);
    // The keyboard's place goes with the move.
    await waitFor(() => expect(document.querySelector('[aria-current="location"]')).toHaveFocus());
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(await node("Order")).toBeInTheDocument();
    expect(address()).toBe(fragment(QUERY));
  });

  test("takes the focus to the breadcrumb only as the move is made, not on a reload of the same entry", async () => {
    stubApi();
    renderWithProviders(
      <Routes>
        <Route path="/repositories/:id/graph" element={<RepositoryGraph />} />
      </Routes>,
      { route: { pathname: "/repositories/3/graph", search: "?revision=8&level=MEMBER&scope=1", state: { moved: true } } },
    );
    await screen.findByRole("navigation", { name: "Scope" });
    await waitFor(() => expect(document.querySelector('[aria-current="location"]')).toHaveTextContent("Order"));
    expect(document.querySelector('[aria-current="location"]')).not.toHaveFocus();
  });

  test("opens the panel of an element, and of a line its counts without places", async () => {
    const api = stubApi();
    renderPage();
    fireEvent.click(await node("Order"));
    expect(await screen.findByRole("dialog", { name: "element 1" })).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("edge:1>2"));
    const panel = await screen.findByRole("dialog", { name: "Dependency" });
    expect(within(panel).getByRole("table", { name: "Places by category and certainty" })).toHaveTextContent("Call or reference");
    expect(within(panel).queryByRole("heading", { name: "Evidence" })).not.toBeInTheDocument();
    expect(api.mock.calls.some(([url]) => url.includes("dependency-sites"))).toBe(false);
  });

  test("is run from the graph without a query, keeps the editor's focus, and clears back to it", async () => {
    stubApi();
    renderPage("");
    expect(await node("app.http")).toBeInTheDocument();
    const toggle = screen.getByRole("button", { name: "Query" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);
    await userEvent.type(await editor(), "MATCH (a:type) RETURN a");
    await userEvent.click(screen.getByRole("button", { name: "Run" }));
    expect(await node("Order")).toBeInTheDocument();
    expect(address()).toContain(fragment("MATCH (a:type) RETURN a"));
    await waitFor(async () => expect(await editor()).toHaveFocus());

    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(await screen.findByRole("navigation", { name: "Scope" })).toBeInTheDocument();
    expect(address()).not.toContain("#query");
    await waitFor(async () => expect(await editor()).toHaveFocus());
    expect(await editor()).toHaveValue("");
    // Closed and opened again, it takes no focus by itself.
    await userEvent.click(screen.getByRole("button", { name: "Query" }));
    await userEvent.click(screen.getByRole("button", { name: "Query" }));
    expect(await editor()).not.toHaveFocus();
  });

  test("marks the boxes with the measure chosen for every picture", async () => {
    stubApi({ graph: () => answer({ nodes: [type(1, "Order", { measures: elementMeasures() }), type(2, "Item")] }) });
    renderPage();
    await node("Order");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Mark" }), "cognitive");
    expect(localStorage.getItem("aleph.viewSettings.graph.mark")).toBe('"cognitive"');
  });
});
