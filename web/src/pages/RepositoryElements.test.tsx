import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { QueryClient } from "@tanstack/react-query";
import type { ElementSummary } from "../api/elements";
import type { RepositoryResponse } from "../api/repositories";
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
  sourceControl,
} from "../test/fixtures";
import { setShownExternal } from "../hooks/useShownExternal";
import { jsonResponse, mockFetch } from "../test/http";
import { act, renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsUser } from "../test/session";
import RepositoryElements from "./RepositoryElements";

const INDEXED = repositoryResponse({ currentRevision, latestJob: indexJob() });
const REINDEXED = repositoryResponse({ currentRevision: { ...currentRevision, id: 6 }, latestJob: indexJob() });

interface Answers {
  repository?: () => RepositoryResponse;
  /** The revision is asked for and no answer comes. */
  revisionHangs?: boolean;
  revision?: Record<string, unknown>;
  kinds?: unknown;
  elements?: (url: string) => ElementSummary[] | Response | Promise<Response>;
  element?: () => Response;
  dependencies?: () => Response;
}

const MEASURED = elementSummary({ measures: elementMeasures() });

function stubApi(answers: Answers = {}) {
  const api = mockFetch([
    { match: "/api/v1/repositories/3", respond: () => jsonResponse(200, answers.repository?.() ?? INDEXED) },
    {
      match: /\/api\/v1\/revisions\/\d+$/,
      respond: () =>
        answers.revisionHangs
          ? new Promise<Response>(() => {})
          : jsonResponse(200, revisionResponse({ measures: revisionMeasures(), ...answers.revision })),
    },
    { match: "/api/v1/kinds", respond: () => jsonResponse(200, answers.kinds ?? kindList) },
    {
      match: /\/api\/v1\/revisions\/\d+\/elements\?/,
      respond: (url) => {
        const found = answers.elements?.(url) ?? [MEASURED];
        return Array.isArray(found) ? jsonResponse(200, { items: found, page: 1, pageSize: 20, total: found.length }) : found;
      },
    },
    { match: "/api/v1/revisions/5/elements/7", respond: answers.element ?? (() => jsonResponse(200, elementDetail())) },
    {
      match: "/api/v1/revisions/5/elements/2",
      respond: () => jsonResponse(200, elementDetail({ id: 2, name: "cart", ancestors: [] })),
    },
    {
      match: /\/elements\/\d+\/dependencies\?/,
      respond: answers.dependencies ?? (() => jsonResponse(200, { items: [], page: 1, pageSize: 20, total: 0, leftOut: { external: 0 } })),
    },
  ]);
  vi.stubGlobal("fetch", api);
  return api;
}

type Api = ReturnType<typeof stubApi>;
const listed = (api: Api) => api.mock.calls.map(([url]) => url).filter((url) => url.includes("/elements?"));
const lastQuery = (api: Api) => new URLSearchParams(listed(api).at(-1)?.split("?")[1]);

function renderPage(queryClient?: QueryClient, search = "") {
  return renderWithProviders(
    <Routes>
      <Route path="/repositories/:id/elements" element={<RepositoryElements />} />
    </Routes>,
    { route: `/repositories/3/elements${search}`, queryClient },
  );
}

const table = () => screen.findByRole("table", { name: "Elements" });

const NONE = { exact: 0, container: 0, candidate: 0 };

/** Two pages of one element each, as far as the list can tell. */
const paged = (url: string) => {
  const second = new URLSearchParams(url.split("?")[1]).get("page") === "2";
  const items = [elementSummary(second ? { id: 7, name: "Basket" } : { id: 2, name: "Cart" })];
  return Promise.resolve(jsonResponse(200, { items, page: second ? 2 : 1, pageSize: 20, total: 40 }));
};

describe("Elements page", () => {
  beforeEach(() => signInAsUser());

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  test("goes back to the first page when libraries are switched, asking once", async () => {
    const api = stubApi({ elements: paged });
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "2" }));
    await screen.findByRole("link", { name: "Basket" });
    const before = listed(api).length;

    act(() => setShownExternal(true));

    await screen.findByRole("link", { name: "Cart" });
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    const pages = listed(api)
      .slice(before)
      .map((url) => new URLSearchParams(url.split("?")[1]).get("page"));
    expect(pages).toEqual(["1"]);
    act(() => setShownExternal(false));
  });

  test("keeps the keyboard's place where switching in the panel takes away the row that opened it", async () => {
    stubApi({ elements: paged });
    const user = userEvent.setup();
    renderWithProviders(
      <main id="main-content" tabIndex={-1}>
        <Routes>
          <Route path="/repositories/:id/elements" element={<RepositoryElements />} />
        </Routes>
      </main>,
      { route: "/repositories/3/elements" },
    );
    await user.click(await screen.findByRole("button", { name: "2" }));
    await user.click(await screen.findByRole("link", { name: "Basket" }));
    const panel = await screen.findByRole("dialog");
    await user.click(await within(panel).findByRole("switch", { name: "Libraries" }));
    // The list behind the panel is at its first page again.
    await waitFor(() => expect(screen.queryByRole("link", { name: "Basket", hidden: true })).not.toBeInTheDocument());

    await user.click(within(panel).getByRole("button", { name: "Close" }));

    await waitFor(() => expect(screen.getByRole("main")).toHaveFocus());
    act(() => setShownExternal(false));
  });

  test("lists the repository's types, the most depended on first, with candidates beside the sure numbers", async () => {
    const api = stubApi();
    renderPage();
    const elements = await table();
    const name = await within(elements).findByRole("link", { name: /Cart/ });
    expect(name.getAttribute("href")).toMatch(/^\/repositories\/3\/element\?revision=5&id=\d+$/);
    const row = name.closest("tr") as HTMLElement;
    expect(await within(row).findByText("Class")).toBeInTheDocument();
    const cells = within(row).getAllByRole("cell");
    expect(cells[1]).toHaveTextContent("shop.cart.Cart");
    expect(cells[3]).toHaveTextContent("172, of which 160 in lambdas");
    expect(cells[4]).toHaveTextContent("12 +3 candidate");
    expect(cells[5]).toHaveTextContent(/^4$/);
    // The changes that reached many: this fixture was not counted for it.
    expect(cells[6]).toHaveTextContent("not measured");
    expect(cells[7]).toHaveTextContent(/^25$/);
    expect(cells[8]).toHaveTextContent("8.5");
    expect(cells[9]).toHaveTextContent("6");
    expect(screen.getByText(/Only elements declared in this repository\./)).toBeInTheDocument();
    expect(lastQuery(api).get("external")).toBe("false");
    // What breaks most if it changes.
    expect(lastQuery(api).get("sort")).toBe("-fanIn");
    expect(screen.getByRole("button", { name: "Most depended on" })).toHaveAttribute("aria-pressed", "true");
    // Fan counts whatever stands at a type's level, not types alone; a type inside another stands a level lower.
    expect(
      screen.getByText(/Types by how many others use them, counting types and the functions and values that stand in no type/),
    ).toHaveTextContent("A nested type is counted among members instead.");
    // Types without test code, and said to be only that.
    expect(lastQuery(api).getAll("category")).toEqual(["TYPE"]);
    expect(lastQuery(api).get("test")).toBe("false");
    expect(screen.getByText("Only types are listed, without test code.")).toBeInTheDocument();
    expect(within(screen.getByRole("navigation", { name: "Repository pages" })).getByRole("link", { name: "Elements" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  test("says what was not computed, and marks test and external elements", async () => {
    const none = { exact: 0, container: 0, candidate: 0 };
    stubApi({
      revision: { elements: undefined, dependencies: undefined, resolution: undefined, measures: undefined },
      elements: () => [elementSummary({ name: "", test: true, external: true, dependsOn: none, usedBy: none, unresolved: 0 })],
    });
    renderPage();
    const elements = await table();
    const row = (await within(elements).findByRole("link", { name: "(no name)" })).closest("tr") as HTMLElement;
    await waitFor(() => expect(within(row).getAllByText("not computed")).toHaveLength(3));
    expect(within(row).getByText("test, external")).toBeInTheDocument();
    expect(screen.getByText(/made without reading declarations/)).toBeInTheDocument();
  });

  test("shows a row's own numbers even where the revision does not say they were computed", async () => {
    stubApi({
      revision: { elements: undefined, dependencies: undefined, resolution: undefined, measures: undefined },
      elements: () => [elementSummary()],
    });
    renderPage();
    const elements = await table();
    const row = (await within(elements).findByRole("link", { name: /Cart/ })).closest("tr") as HTMLElement;
    expect(await screen.findByText(/made without reading declarations/)).toBeInTheDocument();
    const cells = within(row).getAllByRole("cell").map((cell) => cell.textContent);
    expect(cells.slice(3)).toEqual(["not measured", "9", "5 +2 candidate", "not measured", "not measured", "not measured", "6"]);
  });

  test("sorts by the columns the contract lists", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderPage();
    const elements = await table();
    for (const [name, sort] of [
      ["Qualified name", "qualifiedName"],
      ["Used by", "fanIn"],
      ["Used by", "-fanIn"],
      ["Uses", "fanOut"],
      ["Cognitive", "cognitive"],
      ["Cognitive", "-cognitive"],
    ]) {
      await user.click(within(elements).getByRole("button", { name }));
      await waitFor(() => expect(lastQuery(api).get("sort")).toBe(sort));
    }
  });

  const openFilters = async () => {
    const user = userEvent.setup();
    renderPage();
    await table();
    await user.click(screen.getByRole("button", { name: "Filters" }));
    const choose = async (field: string, option: string) => {
      // A list that takes several values stays open after a choice.
      if (!screen.queryByRole("option", { name: option })) await user.click(screen.getByRole("combobox", { name: field }));
      await user.click(await screen.findByRole("option", { name: option }));
    };
    return { user, choose };
  };

  test("filters by name, category and kind", async () => {
    const api = stubApi();
    const { user, choose } = await openFilters();
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Ca");
    // Type is chosen already; the other one is added to it.
    await choose("Category", "Callable");
    await choose("Kind", "Function");

    await waitFor(() => expect(lastQuery(api).get("q")).toBe("Ca"));
    expect(lastQuery(api).getAll("category")).toEqual(["TYPE", "CALLABLE"]);
    expect(lastQuery(api).getAll("kind")).toEqual(["kotlin.function"]);
    expect(screen.getByText("Only these categories are listed: Type, Callable.")).toBeInTheDocument();
    expect(screen.getByText("Only these kinds are listed: Function.")).toBeInTheDocument();
    expect(await screen.findByText("Only names with “Ca” are listed.")).toBeInTheDocument();
    expect(screen.getByText("Test code is left out.")).toBeInTheDocument();
  });

  test.each([
    ["Show them", ["TYPE", "EXTENSION", "CALLABLE", "VALUE"]],
    ["Show test code", []],
  ])("offers %s where no more than that is left out, and keeps to the repository", async (button, categories) => {
    localStorage.setItem("aleph.viewSettings.elements.filter.categories", JSON.stringify(categories));
    const api = stubApi();
    const user = userEvent.setup();
    renderPage();
    await table();

    await user.click(screen.getByRole("button", { name: button }));
    await waitFor(() => expect(lastQuery(api).get("test")).toBeNull());
    expect(lastQuery(api).getAll("category")).toEqual([]);
    expect(lastQuery(api).get("external")).toBe("false");
    // What is left is said, with no button to press for it.
    expect(screen.getByText("Only elements declared in this repository.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Show (them|test code|everything)$/ })).not.toBeInTheDocument();
  });

  test("shows what was left out on request, and counts that as a difference from the start", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderPage();
    await table();
    expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show everything" }));

    await waitFor(() => expect(lastQuery(api).getAll("category")).toEqual([]));
    expect(lastQuery(api).get("test")).toBeNull();
    expect(lastQuery(api).get("external")).toBeNull();
    expect(screen.queryByText(/left out|listed|Only elements/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Filters/ })).toHaveTextContent("3");
    await user.click(screen.getByRole("button", { name: /Filters/ }));
    expect(screen.getByRole("switch", { name: "Libraries" })).toBeChecked();
  });

  test("asks for a chosen kind whatever its category, while the categories are as the list starts", async () => {
    localStorage.setItem("aleph.viewSettings.elements.filter.kinds", JSON.stringify(["kotlin.class"]));
    localStorage.setItem("aleph.viewSettings.elements.filter.test", JSON.stringify(""));
    const api = stubApi();
    renderPage();
    await table();

    await waitFor(() => expect(lastQuery(api).getAll("kind")).toEqual(["kotlin.class"]));
    expect(lastQuery(api).getAll("category")).toEqual([]);
    expect(screen.queryByText(/left out/)).not.toBeInTheDocument();
  });

  test("shows libraries on a switch, and filters by tests and origin", async () => {
    const api = stubApi();
    const { user, choose } = await openFilters();
    expect(screen.queryByRole("combobox", { name: "Declared" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("switch", { name: "Libraries" }));
    await choose("Test code", "Without tests");
    await choose("Origin", "Written");

    await waitFor(() => expect(lastQuery(api).get("origin")).toBe("WRITTEN"));
    expect(lastQuery(api).get("external")).toBeNull();
    expect(lastQuery(api).get("test")).toBe("false");
    expect(screen.queryByText(/Only elements declared/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("switch", { name: "Libraries" }));
    await choose("Test code", "Only tests");
    await waitFor(() => expect(lastQuery(api).get("test")).toBe("true"));
    expect(lastQuery(api).get("external")).toBe("false");
    expect(screen.getByText(/Only elements declared in this repository\./)).toBeInTheDocument();
    await choose("Origin", "Any");
    await waitFor(() => expect(lastQuery(api).get("origin")).toBeNull());
  });

  test("leaves out a stored kind that no plugin declares, and tells same words apart", async () => {
    localStorage.setItem("aleph.viewSettings.elements.filter.kinds", JSON.stringify(["gone.kind", "kotlin.class"]));
    localStorage.setItem("aleph.viewSettings.elements.filter.categories", JSON.stringify(["NONSENSE"]));
    localStorage.setItem("aleph.viewSettings.elements.filtersOpen", "true");
    const api = stubApi({
      kinds: {
        ...kindList,
        elementKinds: [...kindList.elementKinds, { kind: "java.class", plugin: "java", label: "Class", category: "TYPE", external: false, table: false }],
      },
    });
    const user = userEvent.setup();
    renderPage();
    await table();
    await waitFor(() => expect(lastQuery(api).getAll("kind")).toEqual(["kotlin.class"]));
    expect(lastQuery(api).getAll("category")).toEqual([]);
    await user.click(screen.getByRole("combobox", { name: "Kind" }));
    expect(await screen.findByRole("option", { name: "Class (java.class)" })).toBeInTheDocument();
  });

  test("opens an element, and closes it when the repository is indexed again", async () => {
    let repository = INDEXED;
    stubApi({ repository: () => repository });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const user = userEvent.setup();
    renderPage(client);
    const elements = await table();
    await user.click(await within(elements).findByRole("link", { name: /Cart/ }));
    expect(await screen.findByRole("dialog", { name: "Cart" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await user.click(within(elements).getByRole("link", { name: /Cart/ }));
    await screen.findByRole("dialog", { name: "Cart" });

    repository = repositoryResponse({ currentRevision: { ...currentRevision, id: 6 }, latestJob: indexJob() });
    await act(() => client.invalidateQueries({ queryKey: ["repositories"] }));
    expect(await screen.findByText(/indexed again, so the panel was closed/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  test("does not take over the choice the list kept of its own", async () => {
    localStorage.setItem("aleph.viewSettings.elements.filter.declared", JSON.stringify("external"));
    const api = stubApi();
    renderPage();
    await table();
    await waitFor(() => expect(lastQuery(api).get("external")).toBe("false"));
    expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument();
  });

  test("leaves the choice of libraries to the switch when a view is chosen", async () => {
    localStorage.setItem("aleph.viewSettings.shown.external", "true");
    const api = stubApi();
    const user = userEvent.setup();
    renderPage();
    await table();

    await user.click(screen.getByRole("button", { name: "Hardest to read" }));

    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("-cognitive"));
    expect(lastQuery(api).get("external")).toBeNull();
    expect(screen.getByRole("button", { name: "Hardest to read" })).toHaveAttribute("aria-pressed", "true");
    expect(localStorage.getItem("aleph.viewSettings.shown.external")).toBe("true");
  });

  test("follows the switch in the panel over it", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderPage();
    await user.click(await within(await table()).findByRole("link", { name: /Cart/ }));
    const panel = await screen.findByRole("dialog", { name: "Cart" });

    await user.click(await within(panel).findByRole("switch", { name: "Libraries" }));

    await waitFor(() => expect(lastQuery(api).get("external")).toBeNull());
    await user.click(within(panel).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.queryByText(/Only elements declared/)).not.toBeInTheDocument();
  });

  test("keeps the filters of this device, and drops what is not a value", async () => {
    const store = (name: string, value: unknown) =>
      localStorage.setItem(`aleph.viewSettings.elements.filter.${name}`, JSON.stringify(value));
    localStorage.setItem("aleph.viewSettings.shown.external", "true");
    store("test", "true");
    store("origin", "NONSENSE");
    const api = stubApi();
    renderPage();
    await table();
    await waitFor(() => expect(lastQuery(api).get("test")).toBe("true"));
    expect(lastQuery(api).get("external")).toBeNull();
    expect(lastQuery(api).get("origin")).toBeNull();
    // The closed panel says how many filters differ from where it starts.
    expect(screen.getByRole("button", { name: /Filters/ })).toHaveTextContent("2");
  });

  test("says that nothing matches, and that the list could not be loaded", async () => {
    stubApi({ elements: () => [] });
    const first = renderPage();
    expect(await screen.findByText("No element matches these filters.")).toBeInTheDocument();
    first.unmount();

    stubApi({ elements: () => jsonResponse(500, {}) });
    renderPage();
    expect(await screen.findByText("Failed to load the elements")).toBeInTheDocument();
  });

  test("has nothing to list before the first index", async () => {
    stubApi({ repository: () => repositoryResponse() });
    renderPage();
    expect(await screen.findByText("Not indexed yet")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  test("says above the table that dependencies are missing where references were not read", async () => {
    stubApi({ revision: { files: { indexed: 110, syntaxErrors: 4, skipped: 6, noLanguage: 40, withoutReferences: 1200 } } });
    renderPage();
    expect(
      await screen.findByText(
        "Files whose references were not read: 1,200. Their dependencies are missing from the counts below.",
      ),
    ).toBeInTheDocument();
  });

  test("keeps the rows while the same index is asked again, and never shows them as a newer one's", async () => {
    let repository = INDEXED;
    const api = stubApi({
      repository: () => repository,
      elements: (url) =>
        url.includes("/revisions/6/") || url.includes("sort=name") ? new Promise<Response>(() => {}) : [elementSummary()],
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const user = userEvent.setup();
    renderPage(client);
    const elements = await table();
    await within(elements).findByRole("link", { name: /Cart/ });
    await user.click(within(elements).getByRole("button", { name: "Name" }));
    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("name"));
    expect(within(elements).getByRole("link", { name: /Cart/ })).toBeInTheDocument();

    repository = REINDEXED;
    await act(() => client.invalidateQueries({ queryKey: ["repositories"] }));
    await waitFor(() => expect(listed(api).at(-1)).toContain("/revisions/6/"));
    expect(within(elements).queryByRole("link", { name: /Cart/ })).not.toBeInTheDocument();
  });

  test("gives the focus back to the row the panel was opened from", async () => {
    stubApi();
    const user = userEvent.setup();
    renderPage();
    const elements = await table();
    const row = await within(elements).findByRole("link", { name: /Cart/ });
    row.focus();
    await user.keyboard("{Enter}");
    const drawer = await screen.findByRole("dialog", { name: "Cart" });
    // A link inside the panel moves on to another element; the way back is still the row.
    await user.click(await within(drawer).findByRole("link", { name: "cart" }));
    await screen.findByRole("dialog", { name: "cart" });
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(row).toHaveFocus());
  });

  test("asks which index is current when the listed one is gone", async () => {
    let repository = INDEXED;
    stubApi({
      repository: () => repository,
      elements: (url) => {
        if (url.includes("/revisions/6/")) return [elementSummary({ name: "Basket" })];
        repository = REINDEXED;
        return jsonResponse(404, {});
      },
    });
    renderPage();
    expect(await screen.findByRole("link", { name: /Basket/ })).toBeInTheDocument();
  });

  test.each(["element", "dependencies"] as const)(
    "asks which index is current when the panel finds the %s gone",
    async (read) => {
      let repository = INDEXED;
      const gone = () => {
        repository = REINDEXED;
        return jsonResponse(404, {});
      };
      stubApi({ repository: () => repository, [read]: gone });
      const user = userEvent.setup();
      renderPage();
      await user.click(await within(await table()).findByRole("link", { name: /Cart/ }));
      expect(await screen.findByText(/indexed again, so the panel was closed/)).toBeInTheDocument();
    },
  );

  const row = async () => (await within(await table()).findByRole("link", { name: /Cart/ })).closest("tr") as HTMLElement;
  const view = (name: string) => screen.getByRole("button", { name, pressed: false });
  const header = (name: string) => screen.getByRole("columnheader", { name });

  test("asks the hardest to read among the functions written by hand, and says what they are", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderPage();
    await row();

    await user.click(view("Hardest to read"));
    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("-cognitive"));
    expect(lastQuery(api).getAll("category")).toEqual(["CALLABLE"]);
    expect(lastQuery(api).get("origin")).toBe("WRITTEN");
    // Constructors and initialisers are in this list, though the spread leaves them out.
    expect(
      screen.getByText(/^Functions, constructors and initialisers written by hand, by cognitive score/),
    ).toBeInTheDocument();
    expect(screen.getByText("Only functions and endpoints are listed, without test code.")).toBeInTheDocument();
    expect(screen.getByText("Generated and synthesized code is left out.")).toBeInTheDocument();
    expect(header("Cognitive")).toHaveAttribute("aria-sort", "descending");
  });

  test("asks what reaches furthest among the types", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderPage();
    await row();

    await user.click(view("Reaches furthest"));
    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("-fanOut"));
    expect(lastQuery(api).getAll("category")).toEqual(["TYPE"]);
    expect(lastQuery(api).get("origin")).toBeNull();
    expect(screen.getByText(/^Types by how many others they use/)).toHaveTextContent(
      "A nested type is counted among members instead.",
    );
    expect(within(screen.getByRole("group", { name: "Views" })).getAllByRole("button")).toHaveLength(5);
  });

  const everything = async (api: Api) => {
    await waitFor(() => expect(lastQuery(api).getAll("category")).toEqual([]));
    await waitFor(() => expect(lastQuery(api).get("q")).toBeNull());
    for (const filter of ["test", "origin", "external", "kind"]) {
      expect(lastQuery(api).get(filter), filter).toBeNull();
    }
    expect(screen.queryByText(/left out|listed|Only elements/)).not.toBeInTheDocument();
  };

  test.each(["Reaches furthest", "Hardest to read"])("shows everything from the view %s", async (name) => {
    const api = stubApi();
    const user = userEvent.setup();
    renderPage();
    await row();
    await user.click(view(name));

    await user.click(await screen.findByRole("button", { name: "Show everything" }));
    await everything(api);
  });

  test("asks for the hotspots among the functions written by hand, and says what puts one there", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Hotspots" }));

    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("-hotspot"));
    expect(lastQuery(api).get("category")).toBe("CALLABLE");
    expect(lastQuery(api).get("origin")).toBe("WRITTEN");
    expect(screen.getByText(/Each is placed by the lower of its two ranks/)).toBeInTheDocument();
  });

  test("asks for the shared code that keeps changing among the files, and says what reached means", async () => {
    const changes = { total: 25, recent: 8.46, fixes: 6, unknownKind: 5, reaching: 35, recentReaching: 24.06, reached: 34 };
    const api = stubApi({ elements: () => [elementSummary({ name: "Rates.kt", category: "FILE", measures: { changes } })] });
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Shared code that keeps changing" }));
    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("-recentReaching"));
    expect(lastQuery(api).get("category")).toBe("FILE");
    expect(screen.getByText(/^Files by their recent changes that reached at least 5 other files/)).toBeInTheDocument();
    expect(screen.getByText("Only files are listed, without test code.")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /^Reached many/ })).toHaveAttribute("aria-sort", "descending");
    expect(await screen.findByRole("cell", { name: "24.1 of 35" })).toBeInTheDocument();
    // Functions have no such number, so a list of them has no column for it.
    await user.click(screen.getByRole("button", { name: "Hotspots" }));
    await waitFor(() => expect(screen.queryByRole("columnheader", { name: /^Reached many/ })).not.toBeInTheDocument());
  });

  test("leaves the changes that reached many empty for what cannot have them", async () => {
    stubApi({ elements: () => [elementSummary({ name: "Cart", category: "TYPE" }), elementSummary({ id: 99, name: "total", category: "CALLABLE" })] });
    renderPage(undefined, "?files=recentReaching");
    const cell = async (name: RegExp) =>
      within((await within(await table()).findByRole("link", { name })).closest("tr") as HTMLElement).getAllByRole("cell")[6];
    expect(await cell(/^Cart/)).toHaveTextContent("not measured");
    expect(await cell(/^total/)).toBeEmptyDOMElement();
  });

  // The search is remembered, so what the API refuses would fail the list on every visit.
  test.each([
    ["the NUL character", "pri%00ce", "price"],
    ["a name longer than a request line can carry", "x".repeat(9000), "x".repeat(200)],
  ])("remembers nothing the API refuses of a search from its address: %s", async (_, given, searched) => {
    const api = stubApi();
    renderPage(undefined, `?q=${given}`);
    await table();

    await waitFor(() => expect(lastQuery(api).get("q")).toBe(searched));
    expect(localStorage.getItem("aleph.viewSettings.elements.filter.name")).toBe(JSON.stringify(searched));
  });

  test("searches the name its address asks for, by the name alone, and keeps the order", async () => {
    localStorage.setItem("aleph.viewSettings.elements.filter.categories", JSON.stringify(["FILE"]));
    localStorage.setItem("aleph.viewSettings.elements.filter.test", JSON.stringify("false"));
    const api = stubApi();
    renderPage(undefined, "?q=price");
    await table();

    await waitFor(() => expect(lastQuery(api).get("q")).toBe("price"));
    const query = lastQuery(api);
    for (const filter of ["category", "kind", "test", "origin"]) expect(query.has(filter)).toBe(false);
    // Libraries are not a filter of the list: a search leaves the choice as it is.
    expect(query.get("external")).toBe("false");
    expect(screen.getByText(/Only elements declared in this repository\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show everything" })).toBeInTheDocument();
    expect(query.get("sort")).toBe("-fanIn");
    expect(await screen.findByText("Only names with “price” are listed.")).toBeInTheDocument();
  });

  test("opens on the files by the measure of the code map's link", async () => {
    const api = stubApi();
    renderPage(undefined, "?files=recentChanges");
    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("-recentChanges"));
    expect(lastQuery(api).get("category")).toBe("FILE");
  });

  test("says when it was not counted what a change reached, and orders by the names", async () => {
    const api = stubApi({ revision: { measures: revisionMeasures({ reachCounted: false }) } });
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByText(/How many others a change reached was not counted in this index/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Shared code that keeps changing" }));
    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("qualifiedName"));
    expect(screen.queryByText(/^Files by their recent changes that reached/)).not.toBeInTheDocument();
  });

  test("sorts by the changes, all of them and the recent ones", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderPage();
    const header = async (name: string) =>
      within(await screen.findByRole("columnheader", { name: new RegExp(`^${name}`) })).getByRole("button", { name });
    await user.click(await header("Changes"));
    await waitFor(() => expect(lastQuery(api).get("sort")).toMatch(/^-?changes$/));
    await user.click(await header("Recent changes"));
    await waitFor(() => expect(lastQuery(api).get("sort")).toMatch(/^-?recentChanges$/));
  });

  test.each([
    [{ state: "SHALLOW" }, /because the history is not all there\..*git fetch --unshallow/],
    [{ state: "COMPLETE" }, /not measured in this index\. Index again\./],
  ])("says why the changes are missing, and orders by none (%o)", async (history, words) => {
    const api = stubApi({ revision: { measures: revisionMeasures({ changesCounted: false, reachCounted: false }), history } });
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByText(words)).toBeInTheDocument();
    expect(within(screen.getByRole("columnheader", { name: "Changes" })).getByRole("button")).toHaveAccessibleName(
      "About Changes",
    );

    await user.click(screen.getByRole("button", { name: "Hotspots" }));
    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("qualifiedName"));
    expect(screen.queryByText(/Each is placed by the lower/)).not.toBeInTheDocument();
  });

  test("names every filter set by hand that leaves something out, and takes them all away", async () => {
    const stored = {
      name: "Ca",
      categories: ["TYPE", "VALUE"],
      kinds: ["kotlin.class"],
      test: "true",
      origin: "GENERATED",
    };
    for (const [filter, value] of Object.entries(stored)) {
      localStorage.setItem(`aleph.viewSettings.elements.filter.${filter}`, JSON.stringify(value));
    }
    const api = stubApi();
    const user = userEvent.setup();
    renderPage();
    await table();

    for (const sentence of [
      "Only elements declared in this repository.",
      "Only these categories are listed: Type, Value.",
      "Only test code is listed.",
      "Only these kinds are listed: Class.",
      "Only names with “Ca” are listed.",
      "Only generated code is listed.",
    ]) {
      expect(await screen.findByText(sentence)).toBeInTheDocument();
    }
    await user.click(screen.getByRole("button", { name: "Show everything" }));
    await everything(api);
  });

  test("keeps the order stored before there were fan numbers: by places then, by elements now", async () => {
    localStorage.setItem(
      "aleph.viewSettings.elements.paging",
      JSON.stringify({ sortField: "depIn", sortDir: "desc", pageSize: 20 }),
    );
    const api = stubApi();
    renderPage();
    await row();

    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("-fanIn"));
    expect(listed(api).some((url) => url.includes("depIn"))).toBe(false);
    expect(header("Used by")).toHaveAttribute("aria-sort", "descending");
    expect(screen.getByRole("button", { name: "Most depended on" })).toHaveAttribute("aria-pressed", "true");
  });

  test("does not say that nothing matches before it knows what the index measured", async () => {
    localStorage.setItem("aleph.viewSettings.elements.paging", JSON.stringify({ sortField: "name", sortDir: "asc" }));
    const api = stubApi({ revisionHangs: true, elements: () => [] });
    renderPage();
    await table();
    await waitFor(() => expect(listed(api)).toHaveLength(1));
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(screen.queryByText("No element matches these filters.")).not.toBeInTheDocument();
  });

  test("does not ask to index again where the references of no file were read", async () => {
    stubApi({
      revision: {
        measures: { rules: 1, fanCounted: false, changesCounted: true, reachCounted: true },
        files: { indexed: 110, syntaxErrors: 4, skipped: 6, noLanguage: 40, withoutReferences: 114 },
      },
      elements: () => [elementSummary({ dependsOn: NONE, usedBy: NONE, unresolved: 0, referencesRead: false })],
    });
    const user = userEvent.setup();
    renderPage();

    expect(
      await screen.findByText("Not measured: the references of no file were read, so what uses what is not known."),
    ).toBeInTheDocument();
    // Used by, Depends on and Unresolved: none of them is 0.
    await waitFor(async () => expect(within(await row()).getAllByText("not read")).toHaveLength(3));
    expect(screen.queryByText(/Index again/)).not.toBeInTheDocument();
    await user.click(view("Reaches furthest"));
    await waitFor(() => expect(screen.queryByText(/Index again/)).not.toBeInTheDocument());
  });

  test("says what a column counts on request, by keyboard too, and closes on Escape", async () => {
    stubApi();
    const user = userEvent.setup();
    renderPage();
    await row();
    const words = /^How many other elements of the same level use it/;
    expect(screen.queryByText(words)).not.toBeInTheDocument();

    const about = within(header("Used by")).getByRole("button", { name: "About Used by" });
    about.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByText(words)).toBeInTheDocument();
    expect(about).toHaveAttribute("aria-expanded", "true");
    // The panel's lists show more than this counts, and the words say what.
    expect(screen.getByText(words)).toHaveTextContent(
      "Unless it is test code, uses written only in test code are not counted; its panel lists them.",
    );
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByText(words)).not.toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "About Uses" }));
    expect(await screen.findByText(/^How many other elements of the same level it uses/)).toHaveTextContent(
      "Not counted: elements outside the repository and, unless it is test code, uses written only in test code",
    );
    await user.click(screen.getByRole("button", { name: "About Uses" }));

    await user.click(screen.getByRole("button", { name: "About Cognitive" }));
    expect(await screen.findByText(/^How hard the code is to read/)).toBeInTheDocument();
    // Pressing it again takes the words away.
    await user.click(screen.getByRole("button", { name: "About Cognitive" }));
    await waitFor(() => expect(screen.queryByText(/^How hard the code is to read/)).not.toBeInTheDocument());
  });

  test("starts with a view asked for in the address", async () => {
    localStorage.setItem("aleph.viewSettings.elements.filter.name", JSON.stringify("Basket"));
    const api = stubApi();
    renderWithProviders(
      <Routes>
        <Route path="/repositories/:id/elements" element={<RepositoryElements />} />
      </Routes>,
      { route: "/repositories/3/elements?view=hardest" },
    );
    await row();

    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("-cognitive"));
    expect(lastQuery(api).get("q")).toBeNull();
    expect(screen.getByRole("button", { name: "Hardest to read" })).toHaveAttribute("aria-pressed", "true");
    // Nothing was asked in another order on the way there.
    expect(listed(api).every((url) => url.includes("sort=-cognitive"))).toBe(true);
  });

  test("counts places, under their own names, while the revision has no fan numbers", async () => {
    const api = stubApi({
      revision: { measures: revisionMeasures({ fanCounted: false }) },
      elements: () => [elementSummary({ measures: elementMeasures({ fan: undefined }) })],
    });
    const user = userEvent.setup();
    renderPage();
    const found = await row();

    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("-depIn"));
    expect(listed(api).some((url) => url.includes("fanIn"))).toBe(false);
    expect(screen.getByText(/Used by and Uses are not measured in this index. Index again./)).toBeInTheDocument();
    expect(header("Used by, places")).toHaveAttribute("aria-sort", "descending");
    await user.click(screen.getByRole("button", { name: "About Used by, places" }));
    expect(await screen.findByText(/^In how many places it is used/)).toBeInTheDocument();
    expect(within(found).getAllByRole("cell")[5]).toHaveTextContent("5 +2 candidate");
    // The view's words are about elements, which this list does not count.
    expect(screen.queryByText(/Types by how many others/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Most depended on" })).toHaveAttribute("aria-pressed", "true");

    await user.click(view("Reaches furthest"));
    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("-depOut"));
    await user.click(screen.getByRole("button", { name: "Depends on, places" }));
    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("depOut"));
  });

  test("says that a revision was not measured, and orders by nothing it does not have", async () => {
    const api = stubApi({ revision: { measures: undefined }, elements: () => [elementSummary()] });
    const user = userEvent.setup();
    renderPage();
    const found = await row();

    expect(await screen.findByText(/^Not measured. Index again. Until then/)).toBeInTheDocument();
    expect(within(found).getAllByRole("cell")[3]).toHaveTextContent("not measured");
    expect(lastQuery(api).get("sort")).toBe("-depIn");
    expect(screen.queryByRole("button", { name: "Cognitive" })).not.toBeInTheDocument();
    expect(within(header("Cognitive")).getByRole("button", { name: "About Cognitive" })).toBeInTheDocument();

    await user.click(view("Hardest to read"));
    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("qualifiedName"));
    expect(screen.getByText(/the list is ordered by name instead/)).toBeInTheDocument();
    expect(screen.queryByText(/the hardest to read first/)).not.toBeInTheDocument();
  });

  test("does not ask to index again where no file could be read", async () => {
    stubApi({
      revision: {
        measures: undefined,
        files: { indexed: 0, syntaxErrors: 0, skipped: 2, noLanguage: 0, withoutReferences: 0 },
      },
      elements: () => [],
    });
    renderPage();
    await table();

    expect(await screen.findByText("Nothing was measured: no file was read.")).toBeInTheDocument();
    expect(screen.queryByText(/Index again/)).not.toBeInTheDocument();
  });

  test("says that a package's score is a lower bound where files were not read", async () => {
    localStorage.setItem("aleph.viewSettings.elements.filter.categories", JSON.stringify(["NAMESPACE"]));
    stubApi();
    renderPage();
    expect(await screen.findByText(/^Files not read: 6\. They are in no score/)).toBeInTheDocument();
  });
});

describe("Elements page, with the repository's address known", () => {
  beforeEach(() => signInAsUser());

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  test("leads from a file's qualified name, which is its path, and from no other", async () => {
    const path = "src/main/kotlin/shop/cart/Cart.kt";
    stubApi({
      repository: () => ({ ...INDEXED, sourceControl }),
      elements: () => [
        elementSummary({ id: 7, name: "Cart" }),
        elementSummary({ id: 8, name: "Cart.kt", category: "FILE", qualifiedName: path }),
      ],
    });
    renderPage();
    const elements = await table();

    // The names lead into Aleph; one link leads out, beside the qualified name of the file.
    const link = await within(elements).findByRole("link", { name: /^Open / });
    expect(link).toHaveAccessibleName(`Open ${path} in github.com/acme/shop`);
    expect(within(elements).getAllByRole("link")).toHaveLength(3);
    expect(link).toHaveAttribute("href", `https://github.com/acme/shop/blob/${currentRevision.commit.id}/${path}`);
    // Beside the name's link, and inside no other.
    expect(within(elements).getByRole("link", { name: "Cart.kt" })).not.toContainElement(link);
    expect(link.parentElement?.closest("a")).toBeNull();
  });
});

describe("Elements page in a period", () => {
  beforeEach(() => signInAsUser());

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  const listedIn = (commits: number) => () =>
    jsonResponse(200, {
      items: [
        elementSummary({
          measures: elementMeasures({
            changes: { total: 4, recent: 4, fixes: 1, unknownKind: 0, reaching: 3, recentReaching: 3 },
          }),
        }),
      ],
      page: 1,
      pageSize: 20,
      total: 1,
      period: { last: "30d", since: "2023-12-03", until: "2024-01-01", commits },
    });

  test("asks for the period and shows one number of the changes", async () => {
    const api = stubApi({ elements: listedIn(5) });
    renderPage(undefined, "?last=30d");

    const elements = await table();
    const row = (await within(elements).findByRole("link", { name: /Cart/ })).closest("tr") as HTMLElement;

    expect(lastQuery(api).get("last")).toBe("30d");
    expect(within(elements).queryByRole("columnheader", { name: /Recent changes/ })).not.toBeInTheDocument();
    const cells = within(row).getAllByRole("cell");
    expect(cells).toHaveLength(9);
    // The changes that reached many, and the changes: counts, neither halved.
    expect(cells[6]).toHaveTextContent(/^3$/);
    expect(cells[7]).toHaveTextContent(/^4$/);
    expect(screen.queryByText("No commit was written in this period.")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "About Reached many" }));
    expect(await screen.findByText(/^The changes in the period that reached at least 5 others/)).toBeInTheDocument();
  });

  test("says what a view of the history means in a period, and shows its order where the column is gone", async () => {
    const api = stubApi({ elements: listedIn(0) });
    renderPage(undefined, "?last=30d");
    await table();

    await userEvent.click(screen.getByRole("button", { name: "Hotspots" }));

    expect(await screen.findByText(/those that did not change in it come last/)).toBeInTheDocument();
    expect(screen.getByText("No commit was written in this period.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Shared code that keeps changing" }));
    expect(await screen.findByText(/ordered by their changes in the period/)).toBeInTheDocument();
    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("-recentReaching"));
  });

  test("shows an order by the recent changes on the column of the changes", async () => {
    localStorage.setItem("aleph.viewSettings.elements.paging", JSON.stringify({ sortField: "recentChanges", sortDir: "desc" }));
    const api = stubApi({ elements: listedIn(5) });
    renderPage(undefined, "?last=30d");

    const elements = await table();
    await within(elements).findByRole("link", { name: /Cart/ });
    await waitFor(() =>
      expect(within(elements).getByRole("columnheader", { name: /^Changes/ })).toHaveAttribute("aria-sort", "descending"),
    );
    await userEvent.click(within(elements).getByRole("button", { name: "Changes" }));
    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("changes"));
  });
});

describe("Elements of settings files", () => {
  beforeEach(() => signInAsUser());

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  test("says that there is no code to measure, and does not ask to index again", async () => {
    stubApi({
      revision: { measures: revisionMeasures({ noCode: true, fanCounted: false, complexity: undefined }) },
      elements: () => [elementSummary({ kind: "appsettings.key", category: "VALUE", measures: undefined })],
    });
    renderPage();

    expect(await screen.findByText("There is nothing to measure here: no file of code was read.")).toBeInTheDocument();
    expect(screen.queryByText(/Index again/)).not.toBeInTheDocument();
  });

  test("says of a row whose users are followed only in part that none was found, rather than 0", async () => {
    const measures = { fan: { fanOut: 0, possibleFanOut: 0 } };
    stubApi({ elements: () => [elementSummary({ name: "app.name", kind: "appsettings.key", category: "VALUE", measures })] });
    renderPage();

    const row = (await screen.findByRole("link", { name: "app.name" })).closest("tr") as HTMLElement;
    const cells = within(row).getAllByRole("cell");
    expect(cells[4]).toHaveTextContent(/^none found outside tests$/);
    expect(cells[5]).toHaveTextContent(/^0$/);
  });
});
