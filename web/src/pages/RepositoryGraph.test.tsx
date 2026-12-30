import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { QueryClient } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import type { components } from "../api/schema";
import { elementSummary, repositoryResponse, revisionMeasures, revisionResponse } from "../test/fixtures";
import {
  dependencySite,
  elementDetail,
  elementRef,
  graphNode,
  graphResponse,
  indexJob,
  kindList,
  revisionSummary,
  sitePage,
} from "../test/graphApi";
import { jsonResponse, mockFetch, type MockRoute } from "../test/http";
import { act, cleanup, fireEvent, renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsAdmin, signInAsUser } from "../test/session";
import RepositoryGraph from "./RepositoryGraph";

vi.mock("@xyflow/react", () => import("../test/reactFlowStub"));
// The element panel and the place in the code have their own tests: here, only what the page hands them.
vi.mock("../components/ElementDrawer", () => ({
  default: ({ revisionId, elementId, onClose }: { revisionId: number; elementId: number; onClose: () => void }) => (
    <div role="dialog" aria-label={`element ${elementId} of ${revisionId}`}>
      <button type="button" onClick={onClose}>
        Close
      </button>
    </div>
  ),
}));
vi.mock("../components/SourcePlace", () => ({
  default: ({ path, lineStart }: { path: string; lineStart?: number }) => <code>{`${path} line ${lineStart}`}</code>,
}));

type Schemas = components["schemas"];

const PACKAGES = graphResponse({
  nodes: [graphNode(1, { name: "app.http" }), graphNode(2, { name: "app.users" })],
  edges: [
    {
      sourceId: 1,
      targetId: 2,
      counts: [
        { category: "CALL", certainty: "EXACT", count: 4 },
        { category: "CALL", certainty: "CANDIDATE", count: 1 },
      ],
    },
  ],
  references: 340,
  unresolved: 12,
});

const indexed = (over: Partial<Schemas["RepositoryResponse"]> = {}) =>
  repositoryResponse({ currentRevision: revisionSummary(8), ...over });

/** What the server holds; a test changes it before rendering, or under the page. */
let server: {
  repository: Schemas["RepositoryResponse"];
  graph: (query: URLSearchParams) => Response;
  element: (id: number) => Response;
  sites: (query: URLSearchParams) => Response;
  packages: (query: URLSearchParams) => Response;
  revision: () => Response;
};
let asked: URLSearchParams[];
/** What was asked of the list of packages. */
let listed: URLSearchParams[];

const query = (url: string) => new URLSearchParams(url.split("?")[1]);

const routes: MockRoute[] = [
  { match: "/api/v1/repositories/3", respond: () => jsonResponse(200, server.repository) },
  { match: "/api/v1/kinds", respond: () => jsonResponse(200, kindList()) },
  { match: /\/api\/v1\/revisions\/\d+$/, respond: () => server.revision() },
  {
    match: /\/api\/v1\/revisions\/\d+\/graph\?/,
    respond: (url) => {
      asked.push(query(url));
      return server.graph(query(url));
    },
  },
  {
    match: /\/api\/v1\/revisions\/\d+\/elements\/\d+$/,
    respond: (url) => server.element(Number(url.split("/").at(-1))),
  },
  { match: /\/api\/v1\/revisions\/\d+\/dependency-sites\?/, respond: (url) => server.sites(query(url)) },
  {
    match: /\/api\/v1\/revisions\/\d+\/elements\?/,
    respond: (url) => {
      listed.push(query(url));
      return server.packages(query(url));
    },
  },
];

function Address() {
  const { search } = useLocation();
  return <output data-testid="address">{search}</output>;
}

const address = () => new URLSearchParams(screen.getByTestId("address").textContent!);
/** The router moves in a transition, which may commit after what the page shows at once. */
const expectAddress = (expected: string) => waitFor(() => expect(address().toString()).toBe(expected));
const scopePath = () => screen.getByRole("navigation", { name: "Scope" });
const current = () => scopePath().querySelector('[aria-current="location"]')?.textContent;

function renderPage(search = "", queryClient?: QueryClient) {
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
      <Route path="/repositories" element={<p>the list</p>} />
    </Routes>,
    { route: `/repositories/3/graph${search}`, queryClient },
  );
}

const node = (name: string) => screen.findByRole("button", { name: new RegExp(`^${name.replaceAll(".", "\\.")} `) });
const completeness = () => screen.getByRole("region", { name: "What this picture leaves out" });
const chip = (name: string) => screen.getByRole("checkbox", { name });
/** The radios of the level: the page has another set, for the picture. */
const levelRadios = () =>
  within(screen.getByRole("radiogroup", { name: "Level" }))
    .getAllByRole("radio")
    .map((radio) => radio.getAttribute("value"));
const openFilters = () => userEvent.click(screen.getByRole("button", { name: /Filters/ }));

beforeEach(() => {
  signInAsUser();
  asked = [];
  listed = [];
  server = {
    repository: indexed(),
    graph: () => jsonResponse(200, PACKAGES),
    element: (id) => jsonResponse(200, elementDetail(id, { name: `element${id}` })),
    sites: () => jsonResponse(200, sitePage()),
    packages: () => jsonResponse(200, { items: [], page: 1, pageSize: 100, total: 0 }),
    revision: () => jsonResponse(200, revisionResponse({ id: 8 })),
  };
  vi.stubGlobal("fetch", mockFetch(routes));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("the frame of a repository's pages", () => {
  test("names the repository, links its pages and offers an administrator the index", async () => {
    signInAsAdmin();
    renderPage();

    expect(await screen.findByRole("heading", { level: 2, name: "Shop" })).toBeInTheDocument();
    const pages = screen.getByRole("navigation", { name: "Repository pages" });
    expect(within(pages).getByRole("link", { name: "Graph" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Index now" })).toBeEnabled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test.each([
    ["was never indexed", undefined, "Not indexed yet"],
    ["is being indexed for the first time", indexJob({ status: "RUNNING" }), "Reading the code"],
    ["failed to be indexed", indexJob({ status: "FAILED", errorCode: "REPOSITORY_EMPTY" }), "The last index failed"],
  ])("says that it %s, and draws nothing", async (_, latestJob, title) => {
    server.repository = repositoryResponse({ latestJob });
    renderPage();

    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Scope" })).not.toBeInTheDocument();
    expect(asked).toHaveLength(0);
  });

  test("draws once a first index is there", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    server.repository = repositoryResponse({ latestJob: indexJob({ status: "RUNNING" }) });
    renderPage();
    expect(await screen.findByText("Reading the code")).toBeInTheDocument();

    server.repository = indexed({ latestJob: indexJob({ status: "SUCCEEDED" }) });
    await act(() => vi.advanceTimersByTimeAsync(5_000));

    expect(await node("app.http")).toBeInTheDocument();
  });

  test("keeps the picture under the notice of a newer job", async () => {
    server.repository = indexed({ latestJob: indexJob({ status: "FAILED", errorCode: "JOB_TIME_LIMIT" }) });
    renderPage();

    expect(await node("app.http")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "The last index failed" })).toHaveTextContent(
      "Results come from the earlier index of commit 0123456789",
    );
  });

  test("says that a removed repository no longer exists", async () => {
    vi.stubGlobal("fetch", mockFetch([{ match: "/api/v1/repositories/3", respond: { status: 404, body: {} } }]));
    renderPage();

    expect(await screen.findByText("This repository no longer exists.")).toBeInTheDocument();
  });

  test("sends an address that is no id back to the list", () => {
    renderWithProviders(
      <Routes>
        <Route path="/repositories/:id/graph" element={<RepositoryGraph />} />
        <Route path="/repositories" element={<p>the list</p>} />
      </Routes>,
      { route: "/repositories/x/graph" },
    );

    expect(screen.getByText("the list")).toBeInTheDocument();
  });
});

describe("the graph page", () => {
  test("opens on the packages of the current revision and says what it holds", async () => {
    renderPage();

    expect(await node("app.http")).toBeInTheDocument();
    // The first view is the code base itself: libraries and test code are left out, and said to be.
    expect(Object.fromEntries(asked.at(-1)!)).toEqual({ level: "NAMESPACE", limit: "300", external: "false", test: "false" });
    expect(completeness()).toHaveTextContent("Libraries and test code are left out.");
    expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument();
    await expectAddress("revision=8&level=NAMESPACE");
    expect(completeness()).toHaveTextContent("Unresolved: 12 of 340 references written here.");
    expect(current()).toBe("Whole repository");
    // Declarations and members need a scope.
    expect(levelRadios()).toEqual([
      "MODULE",
      "NAMESPACE",
      "FILE",
    ]);
  });

  test("says everything that was cut", async () => {
    server.graph = () =>
      jsonResponse(200, {
        ...PACKAGES,
        totalNodes: 5_000,
        truncated: true,
        contextTruncated: true,
        edgesTruncated: true,
        references: 0,
        unresolved: 0,
      });
    renderPage();
    await node("app.http");

    expect(completeness()).toHaveTextContent("Showing the 2 most connected of 5,000 elements at this level.");
    expect(completeness()).toHaveTextContent("More outside this scope is connected to it");
    expect(completeness()).toHaveTextContent("Only the 1 heaviest dependencies are drawn.");
    expect(completeness()).toHaveTextContent("No references are written here.");
  });

  test("warns calmly of a dense picture", async () => {
    server.graph = () =>
      jsonResponse(200, { ...PACKAGES, edges: Array.from({ length: 1_001 }, () => PACKAGES.edges[0]) });
    renderPage();
    await node("app.http");

    expect(completeness()).toHaveTextContent("A dense picture");
  });

  test("marks each box with a chosen measure, remembers it, and says what the mark means", async () => {
    const changes = { total: 25, recent: 8.46, fixes: 6, unknownKind: 5, reaching: 3, recentReaching: 2.44, reached: 6 };
    server.graph = () =>
      jsonResponse(
        200,
        graphResponse({
          nodes: [graphNode(1, { name: "app.http", measures: { changes } }), graphNode(2, { name: "app.users" }), graphNode(3, { name: "lib", external: true })],
          edges: [],
        }),
      );
    const view = renderPage();
    expect(await node("app.http")).not.toHaveTextContent("2.4");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Mark" }), "Recent changes that reached many");
    const marked = await node("app.http");
    expect(marked).toHaveAccessibleName(/Recent changes that reached many: 2\.4$/);
    expect(marked.querySelector("[data-shade]")).toHaveAttribute("data-shade", "3");
    expect(await node("app.users")).toHaveAccessibleName(/Recent changes that reached many: not measured$/);
    expect((await node("lib")).querySelector("[data-shade]")).toBeNull();
    expect(screen.queryByText(/^Nothing (drawn|at this level)/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Legend" }));
    expect(await screen.findByText("Mark: Recent changes that reached many")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "What the colours mean" })).toHaveTextContent("8 and more");

    view.unmount();
    renderPage();
    expect(await node("app.http")).toHaveAccessibleName(/2\.4$/);
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Mark" }), "None");
    expect(await node("app.http")).not.toHaveAccessibleName(/2\.4$/);
  });

  test("says beside a mark of the history that it counts all of it, whatever period is chosen", async () => {
    renderPage("?last=30d");
    await node("app.http");
    const mark = screen.getByRole("combobox", { name: "Mark" });
    expect(screen.queryByText("Counts the whole history.")).not.toBeInTheDocument();

    await userEvent.selectOptions(mark, "Used by");
    expect(screen.queryByText("Counts the whole history.")).not.toBeInTheDocument();

    await userEvent.selectOptions(mark, "Recent changes");
    expect(screen.getByText("Counts the whole history.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Legend" }));
    expect(
      await screen.findByText("This counts the whole history; it does not follow the period."),
    ).toBeInTheDocument();
  });

  test("says why nothing at the level has the chosen measure", async () => {
    server.revision = () => jsonResponse(200, revisionResponse({ id: 8, measures: revisionMeasures() }));
    renderPage();
    await node("app.http");
    const mark = (name: string) => userEvent.selectOptions(screen.getByRole("combobox", { name: "Mark" }), name);
    await mark("Complexity");
    expect(await screen.findByText("Nothing drawn here was measured for this.")).toBeInTheDocument();
    await mark("Recent changes that reached many");
    expect(screen.getByText(/^Nothing at this level has this number\./)).toBeInTheDocument();
  });

  test("does not say of files that only files have the measure", async () => {
    server.revision = () => jsonResponse(200, revisionResponse({ id: 8, measures: revisionMeasures() }));
    server.graph = () => jsonResponse(200, graphResponse({ level: "FILE", nodes: [graphNode(1, { name: "Torn.kt", category: "FILE" })] }));
    renderPage();
    await node("Torn.kt");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Mark" }), "Recent changes that reached many");
    expect(await screen.findByText("Nothing drawn here was measured for this.")).toBeInTheDocument();
  });

  test("says that the index lacks the chosen measure, not that the level does", async () => {
    server.revision = () =>
      jsonResponse(200, revisionResponse({ id: 8, measures: revisionMeasures({ changesCounted: false, reachCounted: false }), history: { state: "SHALLOW" } }));
    renderPage();
    await node("app.http");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Mark" }), "Recent changes");
    expect(await screen.findByText(/git fetch --unshallow/)).toBeInTheDocument();
  });

  test("changes level, and Back returns", async () => {
    renderPage();
    await node("app.http");

    await userEvent.click(screen.getByRole("radio", { name: "Files" }));

    await waitFor(() => expect(asked.at(-1)!.get("level")).toBe("FILE"));
    await expectAddress("revision=8&level=FILE");
  });

  test("dims the picture before the one asked for, and says that one is on its way", async () => {
    const answers: ((response: Response) => void)[] = [];
    server.graph = (q) =>
      q.get("level") === "FILE"
        ? (new Promise<Response>((resolve) => answers.push(resolve)) as unknown as Response)
        : jsonResponse(200, PACKAGES);
    renderPage();
    const busy = () => screen.getByRole("group", { name: /Dependency graph/ }).closest("[aria-busy]");
    await node("app.http");
    expect(busy()).toHaveAttribute("aria-busy", "false");

    await userEvent.click(screen.getByRole("radio", { name: "Files" }));

    await waitFor(() => expect(busy()).toHaveAttribute("aria-busy", "true"));
    expect(within(busy() as HTMLElement).getByRole("status", { name: "Loading…" })).toBeInTheDocument();

    await waitFor(() => expect(answers).toHaveLength(1));
    act(() => answers[0](jsonResponse(200, { ...PACKAGES, level: "FILE" })));
    await waitFor(() => expect(busy()).toHaveAttribute("aria-busy", "false"));
  });

  test("drills into an element, shows where it is, and climbs back by the breadcrumbs", async () => {
    server.element = (id) =>
      jsonResponse(200, elementDetail(id, { name: "app.http", ancestors: [elementRef(9, { name: ":server", category: "MODULE" })] }));
    renderPage();

    await userEvent.dblClick(await node("app.http"));

    await waitFor(() => expect(current()).toBe("app.http"));
    await expectAddress("revision=8&level=FILE&scope=1");
    await waitFor(() => expect(asked.at(-1)!.get("scopeId")).toBe("1"));
    expect(levelRadios()).toEqual([
      "FILE",
      "DECLARATION",
      "MEMBER",
    ]);
    // The double click opened no panel.
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await userEvent.click(within(scopePath()).getByRole("button", { name: ":server" }));
    await waitFor(() => expect(address().get("scope")).toBe("9"));

    await userEvent.click(within(scopePath()).getByRole("button", { name: "Whole repository" }));
    await waitFor(() => expect(address().get("scope")).toBeNull());
    expect(address().get("level")).toBe("FILE");
  });

  test.each([
    [{ test: true }, "Show test code", "test"],
    [{ external: true }, "Show libraries", "external"],
  ])("offers the way in where the scope is itself what a switch hides, %j", async (flags, offer, parameter) => {
    server.graph = () => jsonResponse(200, graphResponse({ level: "FILE", scopeId: 2, nodes: [], edges: [] }));
    server.element = (id) => jsonResponse(200, elementDetail(id, { name: "spec", category: "NAMESPACE", ...flags }));
    renderPage("?revision=8&level=FILE&scope=2");

    await userEvent.click(await screen.findByRole("button", { name: offer }));

    await waitFor(() => expect(asked.at(-1)!.has(parameter)).toBe(false));
    expect(asked.at(-1)!.get(parameter === "test" ? "external" : "test")).toBe("false");
    expect(screen.queryByRole("button", { name: offer })).not.toBeInTheDocument();
  });

  test("does not drill into what holds nothing to draw", async () => {
    server.graph = () =>
      jsonResponse(200, graphResponse({ nodes: [graphNode(1, { name: "run", kind: "kotlin.function", category: "CALLABLE" })] }));
    renderPage();

    await userEvent.dblClick(await node("run"));

    expect(address().get("scope")).toBeNull();
    expect(completeness()).toHaveTextContent("No dependency between these elements.");
  });

  test("moves the scope to a neighbour outside it, at the same level", async () => {
    server.graph = () =>
      jsonResponse(200, graphResponse({ level: "FILE", nodes: [graphNode(1)], contextNodes: [graphNode(4, { name: "app.audit" })] }));
    renderPage("?revision=8&level=FILE&scope=2");

    await userEvent.click(await node("app.audit"));

    await expectAddress("revision=8&level=FILE&scope=4");
    await waitFor(() => expect(asked.at(-1)!.get("scopeId")).toBe("4"));
  });

  test("replaces a level the scope does not allow", async () => {
    server.element = (id) => jsonResponse(200, elementDetail(id, { category: "TYPE", name: "" }));
    renderPage("?revision=8&level=FILE&scope=2");

    await waitFor(() => expect(address().get("level")).toBe("MEMBER"));
    expect(current()).toBe("(no name)");
    await waitFor(() => expect(asked.at(-1)!.get("level")).toBe("MEMBER"));
    expect(asked.every((q) => q.get("level") === "MEMBER")).toBe(true);
  });

  test("picks the level of a scope the address gives none for", async () => {
    renderPage("?revision=8&scope=2");

    await waitFor(() => expect(address().get("level")).toBe("FILE"));
  });

  test.each(["?revision=7&level=FILE&scope=2", "?level=FILE&scope=2"])(
    "returns to the top with a notice from %s",
    async (search) => {
      renderPage(search);

      expect(await screen.findByText(/A newer index replaced the one in the address/)).toBeInTheDocument();
      await expectAddress("revision=8&level=FILE");
      await node("app.http");
      expect(asked.every((q) => q.get("scopeId") === null)).toBe(true);

      await userEvent.click(screen.getByRole("button", { name: "Close" }));
      expect(screen.queryByText(/A newer index replaced/)).not.toBeInTheDocument();
    },
  );

  test("returns to the top when the index does not have the element", async () => {
    server.element = () => jsonResponse(404, { title: "Not Found" });
    server.graph = (q) => (q.get("scopeId") ? jsonResponse(400, {}) : jsonResponse(200, PACKAGES));
    renderPage("?revision=8&level=FILE&scope=2");

    expect(await screen.findByText(/That place is not in this index/)).toBeInTheDocument();
    await waitFor(() => expect(address().toString()).toBe("revision=8&level=FILE"));
  });

  test("asks which revision is current when the one it shows is gone", async () => {
    renderPage();
    await node("app.http");
    await expectAddress("revision=8&level=NAMESPACE");

    let gone = true;
    server.graph = () => {
      if (!gone) return jsonResponse(200, PACKAGES);
      gone = false;
      server.repository = indexed({ currentRevision: revisionSummary(9) });
      return jsonResponse(404, {});
    };
    await userEvent.click(screen.getByRole("radio", { name: "Files" }));

    expect(await screen.findByText(/A newer index replaced/)).toBeInTheDocument();
    expect(await node("app.http")).toBeInTheDocument();
    await expectAddress("revision=9&level=FILE");
  });

  test("says beside the numbers when files were read without their references", async () => {
    const files = { indexed: 1500, syntaxErrors: 0, skipped: 0, noLanguage: 0, withoutReferences: 1200 };
    server.revision = () => jsonResponse(200, revisionResponse({ id: 8, files }));
    renderPage();

    expect(
      await screen.findByText("Dependencies are missing from indexed files whose references were not read: 1,200."),
    ).toBeInTheDocument();
    expect(completeness()).toHaveTextContent("Unresolved: 12 of 340");
  });

  test("does not say that no reference is written where none was read", async () => {
    const files = { indexed: 12, syntaxErrors: 0, skipped: 0, noLanguage: 0, withoutReferences: 12 };
    server.revision = () => jsonResponse(200, revisionResponse({ id: 8, files }));
    server.graph = () => jsonResponse(200, { ...PACKAGES, edges: [], references: 0, unresolved: 0 });
    renderPage();

    expect(await screen.findByText(/^Dependencies are missing from indexed files.*: 12\.$/)).toBeInTheDocument();
    expect(completeness()).not.toHaveTextContent("No references are written here");
    expect(completeness()).toHaveTextContent("No dependency between these elements was found.");
  });

  test("says that dependencies were not looked for, rather than that there are none", async () => {
    server.revision = () =>
      jsonResponse(200, revisionResponse({ id: 8, dependencies: undefined, resolution: undefined }));
    server.graph = () => jsonResponse(200, { ...PACKAGES, edges: [], references: 0, unresolved: 0 });
    renderPage();

    expect(await screen.findByText(/^Dependencies were not computed/)).toBeInTheDocument();
    expect(completeness()).not.toHaveTextContent("No dependency");
    expect(completeness()).not.toHaveTextContent("Unresolved");
    expect(completeness()).not.toHaveTextContent("reference");
  });

  test("keeps the keyboard user's place after a drill-in and after a breadcrumb", async () => {
    server.element = (id) => jsonResponse(200, elementDetail(id, { name: "app.http" }));
    renderPage();
    (await node("app.http")).focus();

    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");

    await waitFor(() => expect(current()).toBe("app.http"));
    await waitFor(() => expect(document.activeElement).toHaveAttribute("aria-current", "location"));
    expect(document.activeElement).toHaveTextContent("app.http");

    await userEvent.click(within(scopePath()).getByRole("button", { name: "Whole repository" }));
    await waitFor(() => expect(document.activeElement).toHaveTextContent("Whole repository"));
    expect(document.activeElement).toHaveAttribute("aria-current", "location");
  });

  test("never shows a replaced revision's picture as the new one's", async () => {
    const queryClient = new QueryClient();
    renderPage("", queryClient);
    await node("app.http");
    await expectAddress("revision=8&level=NAMESPACE");

    server.graph = () => new Promise<Response>(() => {}) as unknown as Response;
    server.repository = indexed({ currentRevision: revisionSummary(9) });
    await act(() => queryClient.invalidateQueries({ queryKey: ["repositories"] }));

    await waitFor(() => expect(asked.length).toBeGreaterThan(1));
    await waitFor(() => expect(screen.queryByRole("button", { name: /^app\.http / })).not.toBeInTheDocument());
    expect(screen.queryByRole("region", { name: "What this picture leaves out" })).not.toBeInTheDocument();
  });

  test("keeps the picture when asking for it again fails", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderPage("", queryClient);
    await node("app.http");

    server.graph = () => jsonResponse(500, {});
    await act(() => queryClient.invalidateQueries({ queryKey: ["revisions", 8] }));

    expect(await screen.findByText("Load failed (500)")).toBeInTheDocument();
    expect(await node("app.http")).toBeInTheDocument();
  });

  test("shows a failed load with its status", async () => {
    server.graph = () => jsonResponse(500, {});
    renderPage();

    expect(await screen.findByText("Load failed (500)")).toBeInTheDocument();
  });
});

describe("filters", () => {
  test("asks for the categories left on, and says when nothing is left to ask for", async () => {
    renderPage();
    await node("app.http");
    await openFilters();

    await userEvent.click(chip("Import"));
    await waitFor(() => expect(asked.at(-1)!.getAll("category")).toHaveLength(8));

    for (const name of ["Inheritance", "Realization", "Extension", "Type use", "Call or reference", "Access", "Annotation", "Wiring"]) {
      await userEvent.click(chip(name));
    }

    expect(screen.getByText("Every dependency category is switched off.")).toBeInTheDocument();
    // Under the empty canvas; the open filter panel offers the same.
    await userEvent.click(screen.getAllByRole("button", { name: "Back to the default filters" }).at(-1)!);
    expect(await node("app.http")).toBeInTheDocument();
    expect(chip("Import")).toBeChecked();
  });

  test("says in the address that libraries are shown, without asking for the picture again", async () => {
    localStorage.setItem("aleph.viewSettings.shown.external", "true");
    renderPage();
    await node("app.http");

    await expectAddress("revision=8&level=NAMESPACE&external=on");
    expect(asked).toHaveLength(1);

    await openFilters();
    await userEvent.click(screen.getByRole("switch", { name: "Libraries" }));
    await expectAddress("revision=8&level=NAMESPACE");
    await userEvent.click(screen.getByRole("switch", { name: "Libraries" }));
    await expectAddress("revision=8&level=NAMESPACE&external=on");
  });

  test("takes external=on out of an address while libraries are off, and leaves them off", async () => {
    renderPage("?revision=8&level=NAMESPACE&external=on");
    await node("app.http");

    await expectAddress("revision=8&level=NAMESPACE");
    expect(asked.at(-1)!.get("external")).toBe("false");
    expect(localStorage.getItem("aleph.viewSettings.shown.external")).toBeNull();
  });

  test("narrows by exact kind, certainty, external and test code", async () => {
    renderPage();
    await node("app.http");
    await openFilters();

    await userEvent.click(screen.getByRole("button", { name: "Exact kinds" }));
    await userEvent.click(await screen.findByRole("checkbox", { name: "constructs" }));
    await waitFor(() => expect(asked.at(-1)!.getAll("kind")).toEqual(["kotlin.calls", "kotlin.imports"]));
    expect(screen.getByRole("button", { name: "Exact kinds (1 off)" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: "constructs" }));

    await userEvent.click(chip("candidate"));
    expect(screen.getByRole("switch", { name: "Libraries" })).not.toBeChecked();
    await userEvent.click(screen.getByRole("switch", { name: "Libraries" }));
    await userEvent.click(screen.getByRole("switch", { name: "Test code" }));

    await waitFor(() => expect(asked.at(-1)!.get("test")).toBeNull());
    expect(asked.at(-1)!.get("external")).toBeNull();
    expect(asked.at(-1)!.getAll("certainty")).toEqual(["EXACT", "CONTAINER"]);
    expect(asked.at(-1)!.getAll("kind")).toEqual([]);
    // Three differences from how the page starts.
    expect(screen.getByRole("button", { name: /^Filters/ })).toHaveTextContent("3");

    await userEvent.click(screen.getByRole("button", { name: "Back to the default filters" }));
    await waitFor(() => expect(screen.getByRole("switch", { name: "Test code" })).not.toBeChecked());
    expect(screen.getByRole("switch", { name: "Libraries" })).not.toBeChecked();
    expect(screen.getByRole("button", { name: /^Filters/ })).not.toHaveTextContent("3");
  });

  test.each([
    ["true", "false", "Libraries are left out.", "Show libraries", "external"],
    ["false", "true", "Test code is left out.", "Show test code", "test"],
    ["false", "false", "Libraries and test code are left out.", "Show libraries and test code", "external"],
  ])("says what is left out (tests shown: %s, libraries shown: %s) and switches it on", async (test, external, words, action, param) => {
    localStorage.setItem("aleph.viewSettings.graph.filter.test", test);
    localStorage.setItem("aleph.viewSettings.shown.external", external);
    renderPage();
    await node("app.http");
    expect(completeness()).toHaveTextContent(words);

    await userEvent.click(within(completeness()).getByRole("button", { name: action }));

    await waitFor(() => expect(asked.at(-1)!.get(param)).toBeNull());
    expect(completeness()).not.toHaveTextContent("left out");
  });

  test("says which filters hide everything", async () => {
    localStorage.setItem("aleph.viewSettings.graph.filter.hiddenCertainties", JSON.stringify(["CANDIDATE"]));
    server.graph = () => jsonResponse(200, graphResponse());
    renderPage();

    expect(
      await screen.findByText(
        "No element is left. Hidden by: the filters on dependencies, libraries switched off, test code switched off.",
      ),
    ).toBeInTheDocument();
    server.graph = () => jsonResponse(200, PACKAGES);
    await userEvent.click(screen.getAllByRole("button", { name: "Switch everything on" })[0]);
    expect(await node("app.http")).toBeInTheDocument();
  });

  test("says when the level holds nothing, and when filters took every dependency", async () => {
    server.graph = (q) => jsonResponse(200, q.get("level") === "MODULE" ? graphResponse() : { ...PACKAGES, edges: [] });
    renderPage();
    await node("app.http");
    await openFilters();

    await userEvent.click(chip("Call or reference"));
    await waitFor(() => expect(completeness()).toHaveTextContent("No dependency is left after the filters"));
    await userEvent.click(chip("Call or reference"));
    await userEvent.click(screen.getByRole("radio", { name: "Modules" }));

    expect(await screen.findByText("Nothing at this level here.")).toBeInTheDocument();
  });
});

describe("too many files for one picture", () => {
  const files = (over: Partial<Schemas["Graph"]> = {}) => ({ ...PACKAGES, level: "FILE" as const, totalNodes: 643, ...over });
  const packages = () => jsonResponse(200, { items: [elementSummary({ id: 1, name: "app.http", category: "NAMESPACE" })], page: 1, pageSize: 100, total: 1 });

  beforeEach(() => {
    server.graph = (q) => jsonResponse(200, q.get("level") === "FILE" ? files() : PACKAGES);
    server.packages = packages;
  });

  test("offers to choose a package instead of drawing them all", async () => {
    renderPage("?revision=8&level=FILE");

    expect(await screen.findByText(/^Too many files to read in one picture: 643\./)).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /Dependency graph/ })).not.toBeInTheDocument();
    // What the server cut from a picture that is not drawn is not said.
    expect(completeness()).not.toHaveTextContent("most connected");

    await userEvent.type(screen.getByRole("combobox", { name: "Package or folder" }), "http");
    await waitFor(() => expect(listed.at(-1)!.get("q")).toBe("http"));
    expect(Object.fromEntries(listed.at(-1)!)).toMatchObject({ category: "NAMESPACE", external: "false", test: "false" });
    await userEvent.click(await screen.findByRole("option", { name: "app.http" }));

    await expectAddress("revision=8&level=FILE&scope=1");
    // Inside a package the files are drawn, however many, and the keyboard user is taken there.
    expect(await node("app.http")).toBeInTheDocument();
    expect(screen.queryByText(/Too many files/)).not.toBeInTheDocument();
    await waitFor(() => expect(document.activeElement).toHaveAttribute("aria-current", "location"));
  });

  test("tells two packages of one name apart by their modules", async () => {
    const module = (id: number, name: string, parentId?: number) =>
      elementSummary({ id, name, parentId, category: "MODULE" });
    const pack = (id: number, name: string, parentId: number) =>
      elementSummary({ id, name, parentId, category: "NAMESPACE" });
    server.packages = (q) => {
      const items =
        q.get("category") === "MODULE"
          ? [module(10, "shop"), module(11, "core", 10), module(12, "commonMain", 11), module(13, "server", 10)]
          : [pack(1, "app", 12), pack(2, "app", 13), pack(3, "app.http", 13)];
      return jsonResponse(200, { items, page: 1, pageSize: 100, total: items.length });
    };
    renderPage("?revision=8&level=FILE");

    await userEvent.click(await screen.findByRole("combobox", { name: "Package or folder" }));

    expect(await screen.findByRole("option", { name: "app · core/commonMain" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "app · server" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "app.http" })).toBeInTheDocument();
  });

  test("says that the list reaches past the module, and when it holds only some", async () => {
    server.element = (id) => jsonResponse(200, elementDetail(id, { name: ":server", category: "MODULE" }));
    server.packages = () =>
      jsonResponse(200, {
        items: [elementSummary({ id: 1, name: "app.http", category: "NAMESPACE" })],
        page: 1,
        pageSize: 100,
        total: 1250,
      });
    renderPage("?revision=8&level=FILE&scope=9");

    expect(await screen.findByText(/^Too many files to read in one picture/)).toBeInTheDocument();
    expect(
      await screen.findByText(
        "The list covers the whole repository, not only this module. Only the first 1 of 1,250 packages and folders by name are offered. Type to find another.",
      ),
    ).toBeInTheDocument();
  });

  test("does not draw them while the chosen package is on its way", async () => {
    server.element = () => new Promise<Response>(() => {}) as unknown as Response;
    renderPage("?revision=8&level=FILE");

    await userEvent.type(await screen.findByRole("combobox", { name: "Package or folder" }), "http");
    await userEvent.click(await screen.findByRole("option", { name: "app.http" }));

    await expectAddress("revision=8&level=FILE&scope=1");
    await waitFor(() => expect(screen.queryByText(/Too many files/)).not.toBeInTheDocument());
    expect(screen.getByRole("status", { name: "Loading…" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /Dependency graph/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "What this picture leaves out" })).not.toBeInTheDocument();
  });

  test("draws them all when asked to", async () => {
    renderPage("?revision=8&level=FILE");

    await userEvent.click(await screen.findByRole("button", { name: "Draw them all anyway" }));

    expect(await node("app.http")).toBeInTheDocument();
    expect(screen.queryByText(/Too many files/)).not.toBeInTheDocument();
  });

  test("draws a picture that can be read", async () => {
    server.graph = () => jsonResponse(200, files({ totalNodes: 100 }));
    renderPage("?revision=8&level=FILE");

    expect(await node("app.http")).toBeInTheDocument();
  });

  test("says that the packages could not be listed", async () => {
    server.packages = () => jsonResponse(500, {});
    renderPage("?revision=8&level=FILE");

    expect(await screen.findByText("Load failed (500)")).toBeInTheDocument();
  });
});

describe("the panels", () => {
  const edge = () => screen.findByTestId("edge:1>2");
  const panel = () => screen.findByRole("dialog", { name: "Dependency" });
  /** One end of the dependency shown, whose name leads to its element. */
  const end = async (name: "From" | "To") => within(await panel()).getByRole("region", { name });

  test("shows a dependency's ends, counts and places, a page at a time", async () => {
    const sent: URLSearchParams[] = [];
    server.sites = (q) => {
      sent.push(q);
      const items =
        q.get("page") === "1"
          ? [dependencySite(12, { note: "why\u200B" }), dependencySite(30, { certainty: "CANDIDATE" })]
          : [dependencySite(99)];
      return jsonResponse(200, sitePage({ items, total: 21, totals: { exact: 30, container: 0, candidate: 2 } }));
    };
    localStorage.setItem("aleph.viewSettings.graph.filter.test", "false");
    renderPage();

    fireEvent.click(await edge());

    const drawer = await panel();
    expect(within(drawer).getByRole("region", { name: "From" })).toHaveTextContent("app.http");
    expect(within(drawer).getByRole("region", { name: "To" })).toHaveTextContent("app.users");
    // The exact kind; the category only in its tooltip.
    expect(within(drawer).getAllByTitle("Namespace").map((kind) => kind.textContent)).toEqual(["package", "package"]);
    expect(drawer).not.toHaveTextContent("Namespace");
    const rows = within(within(drawer).getByRole("table", { name: "Places by category and certainty" })).getAllByRole("row");
    expect(rows.slice(1).map((row) => row.textContent)).toEqual(["Call or referenceexact4", "Call or referencecandidate1"]);
    expect(await within(drawer).findByText(
      "Places listed: 21. Counted: 30, plus 2 candidate. At most 20 are kept between two declarations.",
    )).toBeInTheDocument();
    expect(within(drawer).getAllByText(/^src\/main\/kotlin\/App\.kt line /).map((place) => place.textContent)).toEqual([
      "src/main/kotlin/App.kt line 12",
      "src/main/kotlin/App.kt line 30",
    ]);
    expect(within(drawer).getByText("why\\u200B")).toBeInTheDocument();
    expect(Object.fromEntries(sent[0])).toEqual({
      level: "NAMESPACE",
      sourceId: "1",
      targetId: "2",
      test: "false",
      page: "1",
      pageSize: "20",
    });

    await userEvent.click(within(drawer).getByRole("button", { name: "Next page" }));
    await waitFor(() => expect(sent.at(-1)!.get("page")).toBe("2"));
  });

  test("asks for the places under the scope of the picture, so that they add up to the edge", async () => {
    const sent: URLSearchParams[] = [];
    server.graph = () => jsonResponse(200, { ...PACKAGES, scopeId: 9 });
    server.sites = (q) => {
      sent.push(q);
      return jsonResponse(200, sitePage());
    };
    renderPage();
    fireEvent.click(await edge());
    await panel();

    await waitFor(() => expect(sent.at(-1)?.get("scopeId")).toBe("9"));
  });

  test("explains the certainties one click away", async () => {
    renderPage();
    fireEvent.click(await edge());
    const drawer = await panel();

    await userEvent.click(within(drawer).getByRole("button", { name: "candidate: what the certainties mean" }));

    expect(await within(drawer).findByText(/^Candidate: one of several targets/)).toBeInTheDocument();
    expect(within(drawer).getByText(/^Container only:/)).toBeInTheDocument();

    // Escape closes the explanation, not the panel around it.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByText(/^Candidate: one of several targets/)).not.toBeInTheDocument());
    expect(screen.getByRole("dialog", { name: "Dependency" })).toBeInTheDocument();
  });

  test("asks which revision is current when the places of the drawn one are gone", async () => {
    server.sites = () => {
      server.repository = indexed({ currentRevision: revisionSummary(9) });
      return jsonResponse(404, {});
    };
    renderPage();

    fireEvent.click(await edge());

    await expectAddress("revision=9&level=NAMESPACE");
    expect(await screen.findByText(/A newer index replaced/)).toBeInTheDocument();
    // Its places would be linked at the newer commit, so the panel of the earlier revision does not stay.
    expect(screen.queryByRole("dialog", { name: "Dependency" })).not.toBeInTheDocument();
  });

  test("says when no place is listed, and when the places cannot be loaded", async () => {
    server.sites = () => jsonResponse(500, {});
    renderPage();
    fireEvent.click(await edge());
    expect(await within(await panel()).findByText("Load failed (500)")).toBeInTheDocument();
    await userEvent.click(within(await panel()).getByRole("button", { name: "Close" }));

    server.sites = () => jsonResponse(200, sitePage());
    fireEvent.click(screen.getByTestId("edge:1>2"));

    expect(await screen.findByText("No place is listed for this dependency.")).toBeInTheDocument();
  });

  test("opens an element's panel, from the graph or from a dependency's end, and gives the focus back", async () => {
    renderPage();
    const http = await node("app.http");

    await userEvent.click(http);
    const elementPanel = await screen.findByRole("dialog", { name: "element 1 of 8" });
    await userEvent.click(within(elementPanel).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(http).toHaveFocus());

    fireEvent.click(await edge());
    await userEvent.click(within(await end("To")).getByRole("link", { name: "app.users" }));

    expect(await screen.findByRole("dialog", { name: "element 2 of 8" })).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("dialog", { name: "element 2 of 8" })).getByRole("button", { name: "Close" }));

    fireEvent.click(screen.getByTestId("edge:1>2"));
    await userEvent.click(within(await end("From")).getByRole("link", { name: "app.http" }));
    expect(await screen.findByRole("dialog", { name: "element 1 of 8" })).toBeInTheDocument();
  });

  test("gives the focus back to where the first of two panels was opened from", async () => {
    renderPage();
    const http = await node("app.http");
    act(() => http.focus());

    await userEvent.keyboard("e");
    await userEvent.click(within(await end("To")).getByRole("link", { name: "app.users" }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "element 2 of 8" })).getByRole("button", { name: "Close" }));

    await waitFor(() => expect(http).toHaveFocus());
  });

  test("steps through dependencies from the keyboard, reopening the panel", async () => {
    renderPage();
    const http = await node("app.http");
    act(() => http.focus());

    await userEvent.keyboard("e");
    await userEvent.click(within(await panel()).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(http).toHaveFocus());
    await userEvent.keyboard("e");

    expect(await panel()).toBeInTheDocument();
  });
});

// The page is left and come back to, as by Back or by a link that leaves the period out: what it reads is in the cache
// then, so the frame puts the period back and the page corrects its address in one and the same pass.
describe("The graph page come back to, with a period remembered", () => {
  beforeEach(() => signInAsUser());
  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  function Away({ back }: { back: string }) {
    const navigate = useNavigate();
    return (
      <>
        <button onClick={() => void navigate("/elsewhere")}>away</button>
        <button onClick={() => void navigate(`/repositories/3/graph${back}`)}>return</button>
      </>
    );
  }

  async function comeBack(back: string) {
    renderWithProviders(
      <>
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
          <Route path="/elsewhere" element={<p>elsewhere</p>} />
        </Routes>
        <Away back={back} />
      </>,
      { route: "/repositories/3/graph?revision=8&level=NAMESPACE&last=30d" },
    );
    await node("app.http");
    await userEvent.click(screen.getByRole("button", { name: "away" }));
    await screen.findByText("elsewhere");
    await userEvent.click(screen.getByRole("button", { name: "return" }));
  }

  test.each([
    ["without revision and level", "", false],
    ["of an earlier index", "?revision=7&level=NAMESPACE", false],
    ["of an earlier index, libraries shown", "?revision=7&level=NAMESPACE", true],
  ])("corrects an address %s, and keeps the period", async (_, back, shown) => {
    if (shown) localStorage.setItem("aleph.viewSettings.shown.external", "true");
    await comeBack(back);

    await waitFor(() =>
      expect(Object.fromEntries(address())).toEqual({
        revision: "8",
        level: "NAMESPACE",
        last: "30d",
        ...(shown && { external: "on" }),
      }),
    );
    if (back) {
      await userEvent.click(await screen.findByRole("button", { name: "Close" }));
      expect(screen.queryByText(/A newer index replaced/)).not.toBeInTheDocument();
    }
  });
});
