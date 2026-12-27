import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { QueryClient } from "@tanstack/react-query";
import type { ElementSummary } from "../api/elements";
import type { RepositoryResponse } from "../api/repositories";
import {
  currentRevision,
  elementDetail,
  elementSummary,
  indexJob,
  kindList,
  repositoryResponse,
  revisionResponse,
} from "../test/fixtures";
import { jsonResponse, mockFetch } from "../test/http";
import { act, renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsUser } from "../test/session";
import RepositoryElements from "./RepositoryElements";

const INDEXED = repositoryResponse({ currentRevision, latestJob: indexJob() });
const REINDEXED = repositoryResponse({ currentRevision: { ...currentRevision, id: 6 }, latestJob: indexJob() });

interface Answers {
  repository?: () => RepositoryResponse;
  revision?: Record<string, unknown>;
  kinds?: unknown;
  elements?: (url: string) => ElementSummary[] | Response | Promise<Response>;
  element?: () => Response;
  dependencies?: () => Response;
}

function stubApi(answers: Answers = {}) {
  const api = mockFetch([
    { match: "/api/v1/repositories/3", respond: () => jsonResponse(200, answers.repository?.() ?? INDEXED) },
    { match: /\/api\/v1\/revisions\/\d+$/, respond: () => jsonResponse(200, revisionResponse(answers.revision)) },
    { match: "/api/v1/kinds", respond: () => jsonResponse(200, answers.kinds ?? kindList) },
    {
      match: /\/api\/v1\/revisions\/\d+\/elements\?/,
      respond: (url) => {
        const found = answers.elements?.(url) ?? [elementSummary()];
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
      respond: answers.dependencies ?? (() => jsonResponse(200, { items: [], page: 1, pageSize: 20, total: 0 })),
    },
  ]);
  vi.stubGlobal("fetch", api);
  return api;
}

type Api = ReturnType<typeof stubApi>;
const listed = (api: Api) => api.mock.calls.map(([url]) => url).filter((url) => url.includes("/elements?"));
const lastQuery = (api: Api) => new URLSearchParams(listed(api).at(-1)?.split("?")[1]);

function renderPage(queryClient?: QueryClient) {
  return renderWithProviders(
    <Routes>
      <Route path="/repositories/:id/elements" element={<RepositoryElements />} />
    </Routes>,
    { route: "/repositories/3/elements", queryClient },
  );
}

const table = () => screen.findByRole("table", { name: "Elements" });

describe("Elements page", () => {
  beforeEach(() => signInAsUser());

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  test("lists the repository's own elements with their sure counts and the candidates beside them", async () => {
    const api = stubApi();
    renderPage();
    const elements = await table();
    const row = (await within(elements).findByRole("button", { name: /Cart/ })).closest("tr") as HTMLElement;
    expect(await within(row).findByText("Class")).toBeInTheDocument();
    const cells = within(row).getAllByRole("cell");
    expect(cells[1]).toHaveTextContent("shop.cart.Cart");
    expect(cells[3]).toHaveTextContent("9");
    expect(cells[4]).toHaveTextContent("5 +2 candidate");
    expect(cells[5]).toHaveTextContent("6");
    expect(screen.getByText(/Only elements declared in this repository\./)).toBeInTheDocument();
    expect(lastQuery(api).get("external")).toBe("false");
    // The most used first: by name, anonymous objects would fill the first page.
    expect(lastQuery(api).get("sort")).toBe("-depIn");
    // What is written in the code, without test code, and said to be only that.
    expect(lastQuery(api).getAll("category")).toEqual(["TYPE", "EXTENSION", "CALLABLE", "VALUE"]);
    expect(lastQuery(api).get("test")).toBe("false");
    expect(screen.getByText("Modules, packages, files and test code are left out.")).toBeInTheDocument();
    expect(within(screen.getByRole("navigation", { name: "Repository pages" })).getByRole("link", { name: "Elements" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  test("says what was not computed, and marks test and external elements", async () => {
    const none = { exact: 0, container: 0, candidate: 0 };
    stubApi({
      revision: { elements: undefined, dependencies: undefined, resolution: undefined },
      elements: () => [elementSummary({ name: "", test: true, external: true, dependsOn: none, usedBy: none, unresolved: 0 })],
    });
    renderPage();
    const elements = await table();
    const row = (await within(elements).findByRole("button", { name: "(no name)" })).closest("tr") as HTMLElement;
    await waitFor(() => expect(within(row).getAllByText("not computed")).toHaveLength(3));
    expect(within(row).getByText("test, external")).toBeInTheDocument();
    expect(screen.getByText(/made without reading declarations/)).toBeInTheDocument();
  });

  test("shows a row's own numbers even where the revision does not say they were computed", async () => {
    stubApi({ revision: { elements: undefined, dependencies: undefined, resolution: undefined } });
    renderPage();
    const elements = await table();
    const row = (await within(elements).findByRole("button", { name: /Cart/ })).closest("tr") as HTMLElement;
    expect(await screen.findByText(/made without reading declarations/)).toBeInTheDocument();
    const cells = within(row).getAllByRole("cell").map((cell) => cell.textContent);
    expect(cells.slice(3)).toEqual(["9", "5 +2 candidate", "6"]);
  });

  test("sorts by the columns the contract lists", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderPage();
    const elements = await table();
    for (const [name, sort] of [
      ["Qualified name", "qualifiedName"],
      ["Used by", "depIn"],
      ["Used by", "-depIn"],
      ["Depends on", "depOut"],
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
    // Four are chosen already; choosing one of them again takes it away.
    await choose("Category", "Extension");
    await choose("Category", "Value");
    await choose("Kind", "Function");

    await waitFor(() => expect(lastQuery(api).get("q")).toBe("Ca"));
    expect(lastQuery(api).getAll("category")).toEqual(["TYPE", "CALLABLE"]);
    expect(lastQuery(api).getAll("kind")).toEqual(["kotlin.function"]);
    expect(screen.queryByText(/Modules, packages/)).not.toBeInTheDocument();
    expect(screen.getByText("Test code is left out.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show test code" }));
    await waitFor(() => expect(lastQuery(api).get("test")).toBeNull());
    expect(lastQuery(api).getAll("category")).toEqual(["TYPE", "CALLABLE"]);
  });

  test("shows what was left out on request, and counts that as a difference from the start", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderPage();
    await table();
    expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show them" }));

    await waitFor(() => expect(lastQuery(api).getAll("category")).toEqual([]));
    expect(lastQuery(api).get("test")).toBeNull();
    expect(screen.queryByText(/left out/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Filters/ })).toHaveTextContent("2");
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

  test("filters by place of declaration, tests and origin", async () => {
    const api = stubApi();
    const { choose } = await openFilters();
    await choose("Declared", "Anywhere");
    await choose("Test code", "Without tests");
    await choose("Origin", "Written");

    await waitFor(() => expect(lastQuery(api).get("origin")).toBe("WRITTEN"));
    expect(lastQuery(api).get("external")).toBeNull();
    expect(lastQuery(api).get("test")).toBe("false");
    expect(screen.queryByText(/Only elements declared/)).not.toBeInTheDocument();

    await choose("Declared", "Outside it");
    await choose("Test code", "Only tests");
    await waitFor(() => expect(lastQuery(api).get("external")).toBe("true"));
    expect(lastQuery(api).get("test")).toBe("true");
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
        elementKinds: [...kindList.elementKinds, { kind: "java.class", plugin: "java", label: "Class", category: "TYPE", external: false }],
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
    await user.click(await within(elements).findByRole("button", { name: /Cart/ }));
    expect(await screen.findByRole("dialog", { name: "Cart" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await user.click(within(elements).getByRole("button", { name: /Cart/ }));
    await screen.findByRole("dialog", { name: "Cart" });

    repository = repositoryResponse({ currentRevision: { ...currentRevision, id: 6 }, latestJob: indexJob() });
    await act(() => client.invalidateQueries({ queryKey: ["repositories"] }));
    expect(await screen.findByText(/indexed again, so the panel was closed/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  test("keeps the filters of this device, and drops what is not a value", async () => {
    const store = (name: string, value: unknown) =>
      localStorage.setItem(`aleph.viewSettings.elements.filter.${name}`, JSON.stringify(value));
    store("declared", "external");
    store("test", "true");
    store("origin", "NONSENSE");
    const api = stubApi();
    renderPage();
    await table();
    await waitFor(() => expect(lastQuery(api).get("external")).toBe("true"));
    expect(lastQuery(api).get("test")).toBe("true");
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
    await within(elements).findByRole("button", { name: /Cart/ });
    await user.click(within(elements).getByRole("button", { name: "Name" }));
    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("name"));
    expect(within(elements).getByRole("button", { name: /Cart/ })).toBeInTheDocument();

    repository = REINDEXED;
    await act(() => client.invalidateQueries({ queryKey: ["repositories"] }));
    await waitFor(() => expect(listed(api).at(-1)).toContain("/revisions/6/"));
    expect(within(elements).queryByRole("button", { name: /Cart/ })).not.toBeInTheDocument();
  });

  test("gives the focus back to the row the panel was opened from", async () => {
    stubApi();
    const user = userEvent.setup();
    renderPage();
    const elements = await table();
    const row = await within(elements).findByRole("button", { name: /Cart/ });
    row.focus();
    await user.keyboard("{Enter}");
    const drawer = await screen.findByRole("dialog", { name: "Cart" });
    // A link inside the panel moves on to another element; the way back is still the row.
    await user.click(await within(drawer).findByRole("button", { name: "cart" }));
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
    expect(await screen.findByRole("button", { name: /Basket/ })).toBeInTheDocument();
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
      await user.click(await within(await table()).findByRole("button", { name: /Cart/ }));
      expect(await screen.findByText(/indexed again, so the panel was closed/)).toBeInTheDocument();
    },
  );
});
