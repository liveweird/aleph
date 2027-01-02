import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { QueryClient } from "@tanstack/react-query";
import type { Endpoints, EndpointWays } from "../api/endpoints";
import type { Revision } from "../api/revisions";
import i18n from "../i18n";
import {
  endpoint,
  endpointsOf,
  lead,
  SHOP_ENDPOINTS,
  SHOP_WAYS,
  USERS,
  wayEnd,
  waysAnswer,
  wayStep,
} from "../test/endpoints";
import { currentRevision, elementDetail, indexJob, kindList, repositoryResponse, revisionResponse } from "../test/fixtures";
import { jsonResponse, mockFetch } from "../test/http";
import { act, fireEvent, renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsUser } from "../test/session";
import RepositoryEndpoints from "./RepositoryEndpoints";

const endpointKind = (plugin: string) => ({
  kind: `${plugin}.endpoint`,
  plugin,
  label: "endpoint",
  category: "CALLABLE" as const,
  external: false,
  table: false,
  endpoint: true,
});
const KINDS = { ...kindList, elementKinds: [...kindList.elementKinds, endpointKind("jakarta"), endpointKind("ktor")] };

function stubApi({
  endpoints = SHOP_ENDPOINTS,
  ways = waysAnswer(),
  revision = {},
  element = elementDetail({ id: USERS, name: "users", kind: "exposed.table", category: "VALUE" }),
  current = () => currentRevision,
}: {
  endpoints?: Endpoints | Response;
  ways?: EndpointWays | Response;
  revision?: Partial<Revision>;
  /** What the panel of an element answers. */
  element?: ReturnType<typeof elementDetail>;
  /** The repository's current revision, asked each time. */
  current?: () => typeof currentRevision;
} = {}) {
  const answer = (body: unknown) => () => (body instanceof Response ? body.clone() : jsonResponse(200, body));
  const api = mockFetch([
    {
      match: "/api/v1/repositories/3",
      respond: () => jsonResponse(200, repositoryResponse({ currentRevision: current(), latestJob: indexJob() })),
    },
    { match: /\/api\/v1\/revisions\/\d+$/, respond: () => jsonResponse(200, revisionResponse(revision)) },
    { match: "/api/v1/kinds", respond: answer(KINDS) },
    { match: /\/revisions\/[56]\/endpoints(\?|$)/, respond: answer(endpoints) },
    { match: /\/revisions\/5\/elements\/\d+\/ways$/, respond: answer(ways) },
    {
      match: /\/api\/v1\/revisions\/5\/elements\/\d+$/,
      respond: () => jsonResponse(200, element),
    },
    {
      match: /\/elements\/\d+\/dependencies\?/,
      respond: () => jsonResponse(200, { items: [], page: 1, pageSize: 20, total: 0, leftOut: { external: 0 } }),
    },
  ]);
  vi.stubGlobal("fetch", api);
  return api;
}

const asked = (api: ReturnType<typeof stubApi>) =>
  api.mock.calls.map(([url]) => url).filter((url) => url.includes("/endpoints"));

function Address() {
  const how = useNavigationType();
  const navigate = useNavigate();
  return (
    <>
      <output data-testid="address" data-how={how}>
        {useLocation().search}
      </output>
      <button type="button" onClick={() => navigate(-1)}>
        back
      </button>
    </>
  );
}

function renderPage(search = "", queryClient?: QueryClient) {
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/repositories/:id/endpoints" element={<RepositoryEndpoints />} />
      </Routes>
      <Address />
    </>,
    { route: `/repositories/3/endpoints${search}`, queryClient },
  );
}

const address = () => screen.getByTestId("address").textContent ?? "";
const tree = () => screen.findByRole("treegrid", { name: /^Endpoints by path and method/ });
const panel = () => screen.getByRole("complementary", { name: "The chosen endpoint" });
const sentences = () => within(screen.getByRole("list", { name: "What stands out" })).getAllByRole("listitem").map((item) => item.textContent);
const names = (grid: HTMLElement) => within(grid).getAllByRole("rowheader").map((head) => head.textContent);
const marks = (button: Element) =>
  [...button.querySelectorAll("svg [data-access]")].map(
    (mark) => `${mark.getAttribute("data-access")}${mark.hasAttribute("data-hollow") ? " hollow" : ""}`,
  );
const cell = (name: string | RegExp) => screen.getByRole("button", { name });
/** The name of a row that opens. This DOM sets its inline parts apart, so what is between them is not held to. */
const opener = (grid: HTMLElement, part: string) => within(grid).getByRole("button", { name: new RegExp(`^/\\s*${part}`) });

beforeEach(() => signInAsUser());
afterEach(async () => {
  vi.unstubAllGlobals();
  localStorage.clear();
  await i18n.changeLanguage("en");
});

describe("the tree of paths", () => {
  test("starts open where a row holds most, sums what is below a closed row, and opens it on a press", async () => {
    const api = stubApi();
    renderPage();
    const grid = await tree();

    expect(asked(api)).toEqual(["/api/v1/revisions/5/endpoints?test=false"]);
    await waitFor(() => expect(address()).toBe("?revision=5"));
    // `/users` holds five of the eight, so it starts open; the others have nothing below them.
    expect(names(grid)).toEqual(["/health", "/users", "/{id}", "/orders", "/… (a part Aleph could not read)"]);
    await userEvent.click(opener(grid, "users"));
    expect(names(grid)).toEqual(["/health", "/users5, 5 endpoints", "/… (a part Aleph could not read)"]);
    expect(within(grid).getAllByRole("columnheader").map((head) => head.textContent)).toEqual([
      "8 endpoints",
      "GET",
      "POST",
      "DELETE",
      "any method",
    ]);

    const below = cell("GET /users and below, 3 endpoints: can write 1 table; can read 2 tables");
    expect(marks(below)).toEqual(["READS", "WRITES"]);
    expect(below).toHaveTextContent("3");
    expect(below).not.toHaveAttribute("aria-pressed");
    expect(marks(cell("ANY /…: can possibly read 1 table"))).toEqual(["READS hollow"]);
    const twice = cell("GET /health, 2 endpoints here: Aleph found no table");
    expect(twice).toHaveTextContent("×2");
    expect(twice.querySelector("[data-none]")).not.toBeNull();

    await userEvent.click(below);
    // `/{id}` is alone at its level, so it is open as soon as it is on show.
    expect(names(grid)).toEqual(["/health", "/users", "/{id}", "/orders", "/… (a part Aleph could not read)"]);
    const row = opener(grid, "users").closest("tr")!;
    expect(row).toHaveAttribute("aria-expanded", "true");
    expect(row).toHaveAttribute("aria-level", "1");
    // Its own cells now, which choose.
    expect(cell("GET /users: can write 1 table; can read 1 table")).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(screen.getByRole("button", { name: "Close all" }));
    expect(names(grid)).toHaveLength(3);
    // Closed by hand, a row stays closed when the one above it is opened, and sums what is below it.
    await userEvent.click(opener(grid, "users"));
    expect(names(grid)).toContain("/{id}3, 3 endpoints");
    await userEvent.click(screen.getByRole("button", { name: "Open all" }));
    expect(names(grid)).toHaveLength(5);
    await userEvent.click(opener(grid, "users"));
    expect(names(grid)).toHaveLength(3);
  });

  test("says what stands out, with links to the endpoints", async () => {
    stubApi();
    renderPage();
    await tree();

    expect(sentences()).toEqual([
      "Endpoints that can lead to a table: 6 of 8. For the others Aleph found no table.",
      "GET endpoints that can write a table: 1 of 5, for example GET /users. Show only these",
      "DELETE /users/{id} can write the most tables that Aleph found: 2.",
      "No endpoint outside test code is seen to lead to audit_log. Aleph may have missed a way, for example when a table is passed to a shared helper.",
      "Methods and paths declared more than once in one module: 1, for example GET /health.",
    ]);
    const list = screen.getByRole("list", { name: "What stands out" });
    expect(within(list).getByRole("link", { name: "audit_log" })).toHaveAttribute("href", "/repositories/3/element?revision=5&id=73");
    // A press on an endpoint chooses it, opens the rows over it and brings it into view.
    const scrolled = vi.spyOn(HTMLElement.prototype, "scrollIntoView");
    await userEvent.click(within(list).getByRole("link", { name: "DELETE /users/{id}" }));
    expect(address()).toBe("?revision=5&endpoint=4");
    expect(cell("DELETE /users/{id}: can write 2 tables")).toHaveAttribute("aria-pressed", "true");
    expect(scrolled).toHaveBeenCalledWith({ block: "nearest", inline: "nearest" });
    // The rows stay open as the next is chosen, and open again when it is asked for anew.
    await userEvent.click(opener(await tree(), "users"));
    expect(screen.queryByRole("button", { name: /^DELETE \/users\/\{id\}:/ })).not.toBeInTheDocument();
    await userEvent.click(within(list).getByRole("link", { name: "DELETE /users/{id}" }));
    expect(cell("DELETE /users/{id}: can write 2 tables")).toHaveAttribute("aria-pressed", "true");
    scrolled.mockRestore();
  });

  test("chooses an endpoint without a step in the history, and says what it leads to", async () => {
    stubApi();
    renderPage();
    await tree();
    expect(panel()).toHaveTextContent("No endpoint chosen");

    await userEvent.click(cell("ANY /…: can possibly read 1 table"));
    expect(screen.getByTestId("address")).toHaveAttribute("data-how", "REPLACE");
    expect(address()).toBe("?revision=5&endpoint=8");
    expect(screen.getByText("Chosen endpoint: ANY /…")).toHaveAttribute("role", "status");
    const side = panel();
    expect(within(side).getByRole("link", { name: "ANY /…" })).toHaveAttribute("href", "/repositories/3/element?revision=5&id=8");
    expect(side).toHaveTextContent("Routes.kt:60-62");
    expect(side).toHaveTextContent("Registered in routes. From the start, only what is written on its lines 60–62 is followed.");
    expect(side).toHaveTextContent("Can possibly read 1 table.");
    // No way is kept for the table here, so it is named apart.
    await waitFor(() => expect(side).toHaveTextContent("No way is shown to:can read userspossible"));
    expect(marks(side)).toEqual(["READS hollow"]);
    // One module: none is named.
    expect(side).not.toHaveTextContent("Module");
    // The name of a table leads to its endpoints, which Back returns from.
    await userEvent.click(within(side).getByRole("link", { name: "users" }));
    expect(screen.getByTestId("address")).toHaveAttribute("data-how", "PUSH");
    expect(address()).toBe("?revision=5&view=tables&endpoint=8&table=71");
  });

  test("links the element panel of an endpoint to what it leads to", async () => {
    stubApi({ element: elementDetail({ id: 1, name: "GET /users", kind: "jakarta.endpoint", category: "CALLABLE" }) });
    renderPage("?revision=5&endpoint=1");
    await tree();
    await userEvent.click(within(panel()).getByRole("link", { name: "GET /users" }));
    const drawer = await screen.findByRole("dialog");

    const link = await within(drawer).findByRole("link", { name: "What this endpoint leads to" });
    expect(link).toHaveAttribute("href", "/repositories/3/endpoints?revision=5&endpoint=1");
    await userEvent.click(link);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(address()).toBe("?revision=5&endpoint=1");
  });

  test("tells both of the endpoints that share a cell", async () => {
    stubApi();
    renderPage();
    await tree();
    await userEvent.click(cell(/^GET \/health/));

    const side = panel();
    expect(within(side).getAllByRole("link", { name: "GET /health" })).toHaveLength(2);
    expect(side).toHaveTextContent("Served by ShopResource.handle6.");
    expect(side).toHaveTextContent("Served by ShopResource.handle7.");
    expect(side).toHaveTextContent("Aleph found no table.");
    expect(side).toHaveTextContent("Types and files that it was seen to pass: 2.");
  });

  test("tells three of many at one method and path and names the rest, each of which can be chosen", async () => {
    const endpoints = [1, 2, 3, 4].map((id) => endpoint(id, "GET", "/a", { passed: 0, line: id }));
    stubApi({ endpoints: endpointsOf(endpoints) });
    renderPage("?revision=5&endpoint=1");
    await tree();

    const side = panel();
    expect(within(side).getAllByRole("heading", { level: 3 })).toHaveLength(3);
    expect(side).toHaveTextContent("Also of this method and path:");
    expect(side).not.toHaveTextContent("seen to pass");
    await userEvent.click(within(side).getAllByRole("link", { name: "GET /a" })[3]);
    expect(address()).toBe("?revision=5&endpoint=4");
    expect(within(panel()).getAllByRole("heading", { level: 3 })[0].parentElement).toHaveTextContent("ShopResource.java:4");
  });

  test("is one stop for the Tab key, and the arrow keys move between names and marks", async () => {
    stubApi();
    renderPage();
    const grid = await tree();
    const stops = () => [...grid.querySelectorAll<HTMLElement>("[data-place]")].filter((place) => place.tabIndex === 0);
    expect(stops()).toEqual([cell("GET /health, 2 endpoints here: Aleph found no table")]);
    await userEvent.click(opener(grid, "users"));

    const scrolled = vi.spyOn(HTMLElement.prototype, "scrollIntoView");
    act(() => cell(/^GET \/health/).focus());
    await userEvent.keyboard("{ArrowDown}");
    expect(cell(/^GET \/users and below/)).toHaveFocus();
    expect(stops()).toEqual([document.activeElement]);
    expect(scrolled).toHaveBeenCalledWith({ block: "nearest", inline: "nearest" });
    await userEvent.keyboard("{ArrowLeft}");
    expect(opener(grid, "users")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(names(grid)).toContain("/{id}");
    await userEvent.keyboard("{ArrowRight}{Enter}");
    expect(address()).toContain("endpoint=1");
    await userEvent.keyboard("{Control>}{ArrowDown}{/Control}{ArrowUp}{ArrowUp}{ArrowUp}");
    // Up from a mark goes to the marks of its column, and no further than the last of them.
    expect(cell(/^GET \/health/)).toHaveFocus();
    // A key on the table itself, which is no place in the tree, is left to the browser.
    expect(fireEvent.keyDown(grid, { key: "ArrowDown" })).toBe(true);
    expect(cell(/^GET \/health/)).toHaveFocus();
    scrolled.mockRestore();
  });

  test("keeps the keys in the tree where a mark opens a row that then has no mark of its own", async () => {
    const paths = ["/api/v1/a", "/api/v1/b", "/x", "/y", "/z"];
    stubApi({ endpoints: endpointsOf(paths.map((path, index) => endpoint(index + 1, "GET", path))) });
    renderPage();
    const grid = await tree();

    cell(/^GET \/api\/v1 and below, 2 endpoints/).focus();
    await userEvent.keyboard("{Enter}");
    expect(names(grid)).toContain("/a");
    expect(opener(grid, "api")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(cell(/^GET \/api\/v1\/a:/)).toHaveFocus();
  });

  test("opens the rows over an endpoint chosen while a filter held", async () => {
    const paths = ["/a/b/c", "/a/d", "/x", "/y", "/z"];
    stubApi({ endpoints: endpointsOf(paths.map((path, index) => endpoint(index + 1, "GET", path))) });
    renderPage();
    await tree();
    await userEvent.click(screen.getByRole("textbox", { name: "Part of a path" }));
    await userEvent.paste("b/c");
    // Filtered, the endpoint is alone, its whole path in one row.
    await userEvent.click(cell(/^GET \/a\/b\/c:/));
    await userEvent.click(screen.getByRole("button", { name: "Clear the part of a path" }));

    expect(names(await tree())).toContain("/b/c");
    expect(cell(/^GET \/a\/b\/c:/)).toHaveAttribute("aria-pressed", "true");
  });

  test("opens and brings into view the chosen endpoint that a filter had left out", async () => {
    const scrolled = vi.spyOn(Element.prototype, "scrollIntoView");
    const paths = ["/a/b", "/a/c", "/x", "/y", "/z"];
    const data = endpointsOf(
      paths.map((path, index) => endpoint(index + 1, "GET", path)),
      { leads: [lead(1, USERS, "WRITES")] },
    );
    stubApi({ endpoints: data });
    renderPage("?revision=5&endpoint=1");
    await tree();
    // The rows over the chosen endpoint start open.
    await userEvent.click(screen.getByRole("button", { name: "Close all" }));
    await userEvent.click(screen.getByRole("textbox", { name: "Part of a path" }));
    await userEvent.paste("x");
    scrolled.mockClear();

    await userEvent.click(within(screen.getByRole("list", { name: "What stands out" })).getAllByRole("link", { name: "GET /a/b" })[0]);

    const pressed = cell(/^GET \/a\/b:/);
    expect(pressed).toHaveAttribute("aria-pressed", "true");
    expect(scrolled.mock.contexts).toContain(pressed);
    scrolled.mockRestore();
  });

  test("shows each module under its name, the largest first", async () => {
    const endpoints = [
      endpoint(1, "GET", "/a", { moduleId: 2 }),
      endpoint(2, "GET", "/a", { moduleId: 1 }),
      endpoint(3, "POST", "/b", { moduleId: 1 }),
      endpoint(4, "GET", "/c", { moduleId: undefined }),
    ];
    const modules = [
      { id: 1, name: "web" },
      { id: 2, name: "api" },
    ];
    stubApi({ endpoints: endpointsOf(endpoints, { modules }) });
    renderPage();
    const grid = await tree();

    expect(names(grid)).toEqual(["web2 endpoints", "/a", "/b", "no module1 endpoint", "/c", "api1 endpoint", "/a"]);
    expect(within(grid).getByRole("link", { name: "web" })).toHaveAttribute("href", "/repositories/3/element?revision=5&id=1");
    await userEvent.click(within(grid).getByRole("link", { name: "api" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  test("tells the module of the chosen endpoint where there are several", async () => {
    const endpoints = [endpoint(1, "GET", "/a", { moduleId: 2 }), endpoint(2, "GET", "/b", { moduleId: 1 })];
    const modules = [
      { id: 1, name: "web" },
      { id: 2, name: "api" },
    ];
    stubApi({ endpoints: endpointsOf(endpoints, { modules }) });
    renderPage("?revision=5&endpoint=1");
    await tree();

    expect(panel()).toHaveTextContent("Module api");
    await userEvent.click(screen.getByRole("button", { name: "The same as a table" }));
    const list = screen.getByRole("table", { name: "Endpoints and the tables they lead to" });
    expect(within(list).getByRole("columnheader", { name: "Module" })).toBeInTheDocument();
    expect(within(list).getByRole("link", { name: "web" })).toBeInTheDocument();
  });

  test("draws no cell again but those of the rows that the choice changes", async () => {
    stubApi();
    renderPage();
    await tree();
    const before = cell(/^ANY \/…/);
    await userEvent.click(cell(/^GET \/health/));
    expect(cell(/^ANY \/…/)).toBe(before);
    expect(cell(/^GET \/health/)).toHaveAttribute("aria-pressed", "true");
  });

  test("says the same as a table, closed until asked for", async () => {
    stubApi();
    renderPage();
    await tree();
    await userEvent.click(screen.getByRole("button", { name: "The same as a table" }));
    const list = screen.getByRole("table", { name: "Endpoints and the tables they lead to" });
    const cells = (name: string) =>
      within(within(list).getAllByRole("rowheader", { name })[0].closest("tr")!).getAllByRole("cell").map((one) => one.textContent);

    expect(cells("GET /users/{id}")).toEqual(["ShopResource.handle3", "src/ShopResource.java:13", "none found", "users, orders (possible)"]);
    expect(cells("GET /health")).toEqual(["ShopResource.handle6", "src/ShopResource.java:40", "none found", "none found"]);
    // A press on an endpoint chooses it in the tree.
    await userEvent.click(within(list).getByRole("link", { name: "GET /users/{id}/orders" }));
    expect(address()).toContain("endpoint=5");
    await userEvent.click(screen.getByRole("button", { name: "The same as a table" }));
    expect(screen.queryByRole("table", { name: "Endpoints and the tables they lead to" })).not.toBeInTheDocument();
  });
});

describe("the ways to the tables", () => {
  const way = (name = "GET /users") => screen.findByRole("list", { name: `The way from ${name}` });

  test("draws the functions as a tree, with the tables where they are used, and no code", async () => {
    const api = stubApi({ ways: SHOP_WAYS });
    renderPage("?revision=5&endpoint=1");
    const list = await way();

    expect(api.mock.calls.map(([url]) => url)).toContain("/api/v1/revisions/5/elements/1/ways");
    const steps = within(list).getAllByRole("listitem");
    // What goes on from a step is under it.
    expect(within(steps[1]).getAllByRole("listitem")).toHaveLength(3);
    const own = steps.map((step) => step.firstElementChild!);
    expect(own[0].textContent).toBe("ShopResource.list");
    expect(own[0]).toHaveAttribute("title", "src/ShopResource.java:20");
    expect(own[2].textContent).toBe("StoredUsers.loadin a subtypepossible");
    expect(steps[2]).toHaveAttribute("data-possible", "true");
    // The type is not named again under itself.
    expect(own[3].textContent).toBe("rowdeclared insidecan read usersused the same way in 2 more functions");
    expect(own[4].textContent).toBe("auditcan write orders");
    expect(within(list).getByRole("link", { name: "StoredUsers" })).toHaveAttribute("href", "/repositories/3/element?revision=5&id=903");
    expect(marks(list)).toEqual(["READS", "WRITES"]);
    expect(panel()).toHaveTextContent(
      "A way shown to a table is the shortest sure one, or where none is sure, the shortest possible one. The calls are in the code, but a request may not take them: Aleph does not see conditions.",
    );
    expect(panel()).not.toHaveTextContent("No way is shown");
    await userEvent.click(within(list).getByRole("link", { name: "all" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  test("tells a read and a write of one table apart where they are not alike", async () => {
    const data = endpointsOf([endpoint(1, "GET", "/users", { line: 7, lineEnd: 7 })], {
      leads: [lead(1, USERS, "READS"), lead(1, USERS, "WRITES", true), lead(1, 72, "READS"), { ...lead(1, 72, "WRITES"), users: 3 }],
    });
    const ways = waysAnswer({
      steps: [wayStep(0, "routes")],
      ends: [
        wayEnd(USERS, "READS", 0, { users: 2 }),
        wayEnd(USERS, "WRITES", 0, { possible: true }),
        wayEnd(72, "READS", 0),
        // No way fitted, and one to a table that is not counted, which is not shown.
        wayEnd(72, "WRITES", undefined),
        wayEnd(999, "READS", 0),
      ],
    });
    stubApi({ endpoints: data, ways });
    renderPage("?revision=5&endpoint=1");
    const list = await way();

    expect(within(list).getByRole("listitem").firstElementChild!.textContent).toBe(
      "routesline 7can read usersused the same way in 1 more functioncan write userspossiblecan read orders",
    );
    // Where no function is shown, all of them are counted.
    expect(panel()).toHaveTextContent("No way is shown to:can write ordersused this way in 3 functions");
  });

  test("says both of a chip that reads surely and writes possibly", async () => {
    const data = endpointsOf([endpoint(1, "GET", "/users")], {
      leads: [lead(1, USERS, "READS"), lead(1, USERS, "WRITES", true)],
    });
    const ways = waysAnswer({
      steps: [wayStep(0, "list")],
      ends: [wayEnd(USERS, "READS", 0), wayEnd(USERS, "WRITES", 0, { possible: true })],
    });
    stubApi({ endpoints: data, ways });
    renderPage("?revision=5&endpoint=1");

    expect(within(await way()).getByRole("listitem")).toHaveTextContent("listcan read can write userswrite possible");
  });

  test("shows the ways to what an endpoint passes where it leads to no table", async () => {
    stubApi({
      endpoints: endpointsOf([endpoint(1, "GET", "/users")]),
      ways: waysAnswer({ steps: [wayStep(0, "list"), wayStep(1, "check")] }),
    });
    renderPage("?revision=5&endpoint=1");
    await way();

    expect(panel()).toHaveTextContent("Types and files that it was seen to pass: 2.");
    expect(panel()).toHaveTextContent("The ways to the nearest of them are shown, 16 at most.");
    expect(panel()).not.toHaveTextContent("A way shown to a table");
    expect(panel()).toHaveTextContent("Aleph does not see conditions.");
  });

  test("asks for no way where there is none to ask for", async () => {
    const data = endpointsOf([endpoint(1, "GET", "/a", { passed: 0 }), endpoint(2, "GET", "/b", { followed: false })]);
    const api = stubApi({ endpoints: data });
    renderPage("?revision=5&endpoint=1");
    await tree();
    await userEvent.click(cell(/^GET \/b:/));

    expect(api.mock.calls.filter(([url]) => url.endsWith("/ways"))).toEqual([]);
  });

  test("says that the ways could not be loaded, beside what is known without them", async () => {
    stubApi({ ways: jsonResponse(500, {}) });
    renderPage("?revision=5&endpoint=1");
    await tree();

    expect(await within(panel()).findByRole("alert")).toBeInTheDocument();
    expect(panel()).toHaveTextContent("Can write 1 table; can read 1 table.");
  });
});

describe("the filters", () => {
  test("opens what a part of a path matches, as one step of the history", async () => {
    stubApi();
    renderPage();
    await tree();

    await userEvent.click(screen.getByRole("textbox", { name: "Part of a path" }));
    await userEvent.paste("orders");
    expect(screen.getByTestId("address")).toHaveAttribute("data-how", "PUSH");
    expect(address()).toBe("?revision=5&q=orders");
    expect(names(await tree())).toEqual(["/users/{id}/orders"]);
    await userEvent.type(screen.getByRole("textbox", { name: "Part of a path" }), "x");
    expect(screen.getByTestId("address")).toHaveAttribute("data-how", "REPLACE");
    expect(screen.getByRole("textbox", { name: "Part of a path" })).toHaveValue("ordersx");
    expect(screen.getByText("No endpoint matches these filters.", { exact: false })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "back" }));
    expect(screen.getByRole("textbox", { name: "Part of a path" })).toHaveValue("");
    expect(names(await tree())).toHaveLength(5);
  });

  test("shows only the GET that can write, and everything again", async () => {
    stubApi();
    renderPage();
    await tree();

    await userEvent.click(screen.getByRole("button", { name: "Show only these" }));
    expect(screen.getByTestId("address")).toHaveAttribute("data-how", "PUSH");
    expect(address()).toBe("?revision=5&write=on");
    expect(screen.getByRole("switch", { name: "Only GET that can write" })).toBeChecked();
    expect(names(await tree())).toEqual(["/users"]);
    // Every row is open while a filter holds, so there is nothing to open or close.
    expect(screen.queryByRole("button", { name: "Open all" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("switch", { name: "Only GET that can write" }));
    expect(address()).toBe("?revision=5");
    await userEvent.click(screen.getByRole("switch", { name: "Only GET that can write" }));
    await userEvent.click(screen.getByRole("button", { name: "Stop showing only these" }));
    expect(address()).toBe("?revision=5");
    // "These" are all of them, whatever part of a path was asked for.
    await userEvent.click(screen.getByRole("textbox", { name: "Part of a path" }));
    await userEvent.paste("orders");
    await userEvent.click(screen.getByRole("button", { name: "Show only these" }));
    expect(address()).toBe("?revision=5&write=on");
    await userEvent.click(screen.getByRole("switch", { name: "Only GET that can write" }));

    // An endpoint the filters hide is shown with them dropped.
    await userEvent.click(screen.getByRole("switch", { name: "Only GET that can write" }));
    await userEvent.click(within(screen.getByRole("list", { name: "What stands out" })).getByRole("link", { name: "DELETE /users/{id}" }));
    expect(address()).toBe("?revision=5&endpoint=4");
  });

  test("offers everything back where the filters leave no endpoint", async () => {
    stubApi();
    renderPage("?revision=5&q=nothing&write=on");

    expect(await screen.findByText("No endpoint matches these filters.", { exact: false })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear the filters" }));
    expect(await tree()).toBeInTheDocument();
    expect(address()).toBe("?revision=5");
  });

  test("counts tests when asked, remembers it, and shows the old answer with its own words meanwhile", async () => {
    const api = stubApi();
    let answer!: () => void;
    const held = new Promise<Response>((resolve) => {
      answer = () => resolve(jsonResponse(200, SHOP_ENDPOINTS));
    });
    vi.stubGlobal("fetch", (url: string, init?: RequestInit) =>
      url === "/api/v1/revisions/5/endpoints" ? held : api(url, init),
    );
    renderPage();
    await tree();
    await userEvent.click(screen.getByRole("switch", { name: "Count tests too" }));

    expect(localStorage.getItem("aleph.viewSettings.endpoints.tests")).toBe("true");
    expect(sentences()).toContain("No endpoint outside test code is seen to lead to audit_log. Aleph may have missed a way, for example when a table is passed to a shared helper.");
    await act(async () => answer());
    await waitFor(() => expect(sentences()).toContain("No endpoint is seen to lead to audit_log. Aleph may have missed a way, for example when a table is passed to a shared helper."));
  });
});

describe("what is not known", () => {
  test("says to index again where the endpoints were not followed, and draws nothing", async () => {
    const unknown = SHOP_ENDPOINTS.endpoints.map((one) => ({ ...one, followed: false }));
    stubApi({ endpoints: { ...SHOP_ENDPOINTS, waysKnown: false, endpoints: unknown, leads: [] } });
    renderPage();

    expect(await screen.findByText(/^The endpoints of this index were not followed to their tables/)).toBeInTheDocument();
    expect(screen.queryByRole("treegrid")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Count tests too" })).toBeInTheDocument();
  });

  test("keeps apart what was not followed, what was followed in part, and what leads to no table", async () => {
    const endpoints = [
      endpoint(1, "GET", "/a/x"),
      endpoint(2, "GET", "/a/y", { followed: false }),
      endpoint(3, "GET", "/b", { cut: true, reached: 20_000 }),
      endpoint(4, "POST", "/b", { cut: true, reached: 20_000, passed: 40 }),
      endpoint(5, "GET", "/c", { followed: false }),
      endpoint(6, "GET", "/d"),
    ];
    stubApi({ endpoints: endpointsOf(endpoints, { leads: [lead(1, USERS, "READS"), lead(3, USERS, "WRITES", true)] }) });
    renderPage();
    await tree();

    const some = cell("GET /a and below, 2 endpoints: can read 1 table; not followed among them: 1");
    expect(some).toHaveTextContent("?2");
    const part = cell("GET /b: can possibly write 1 table; Aleph stopped early, so there can be more tables");
    expect(part).toHaveTextContent("+");
    const empty = cell("POST /b: Aleph found no table; Aleph stopped early, so there can be more tables");
    expect(empty.querySelector("[data-none]")).toBeNull();
    const unfollowed = cell("GET /c: not followed, so the tables are not known");
    expect(unfollowed).toHaveTextContent("?");
    expect(unfollowed.querySelector("[data-none]")).toBeNull();
    expect(cell("GET /d: Aleph found no table").querySelector("[data-none]")).not.toBeNull();
    expect(screen.getByRole("list", { name: "What the marks mean" })).toHaveTextContent("not followed");
    expect(screen.getByRole("list", { name: "What the marks mean" })).toHaveTextContent("Aleph stopped early, there can be more");

    expect(sentences()).toEqual([
      "Followed endpoints that can lead to a table: 2 of 4. For the others Aleph found no table.",
      "GET endpoints that possibly write a table, none of them surely: 1 of 3, for example GET /b. Show only these",
      "Endpoints that Aleph did not follow: 2. It reached a limit for the whole index first, so nothing is known of what they lead to.",
      "Endpoints that Aleph followed only up to its limit: 2. They can lead to more tables than are shown.",
    ]);

    await userEvent.click(cell(/^GET \/c:/));
    expect(panel()).toHaveTextContent("Aleph did not follow this endpoint: it reached a limit for the whole index first.");
    expect(panel()).not.toHaveTextContent("Aleph found no table");
    await userEvent.click(cell(/^POST \/b:/));
    expect(panel()).toHaveTextContent("Aleph found no table.Aleph stopped after following 20,000 functions, so there can be more tables.");
    expect(panel()).toHaveTextContent("Types and files that it was seen to pass: 40.");

    await userEvent.click(screen.getByRole("button", { name: "The same as a table" }));
    const list = screen.getByRole("table", { name: "Endpoints and the tables they lead to" });
    expect(within(list).getAllByRole("cell", { name: "not followed" })).toHaveLength(4);
    expect(within(list).getAllByRole("cell", { name: "(there can be more)" })).toHaveLength(3);
  });

  test("says that nothing was followed without naming numbers of it", async () => {
    stubApi({ endpoints: endpointsOf([endpoint(1, "GET", "/a", { followed: false })]) });
    renderPage();
    await tree();

    expect(sentences()).toEqual([expect.stringMatching(/^Endpoints that Aleph did not follow: 1\./)]);
  });

  test("says so where the code has no table, and shows what endpoints pass instead", async () => {
    const data = endpointsOf([endpoint(1, "GET", "/a"), endpoint(2, "GET", "/b", { cut: true })], { tables: [] });
    stubApi({ endpoints: data });
    renderPage();
    await tree();

    expect(sentences()).toEqual([
      "Aleph found no table outside test code. For an endpoint, the page shows the types and files it passes instead.",
    ]);
    expect(screen.queryByRole("switch", { name: "Only GET that can write" })).not.toBeInTheDocument();
    expect(screen.getByRole("list", { name: "What the marks mean" })).not.toHaveTextContent("reads");
    expect(screen.queryByText(/^A mark sums up/)).not.toBeInTheDocument();

    // Where Aleph stopped early there can be no more tables either.
    const stopped = cell("GET /b: Aleph found no table; Aleph stopped early");
    expect(screen.getByRole("list", { name: "What the marks mean" })).toHaveTextContent(/Aleph stopped early$/);
    await userEvent.click(stopped);
    expect(panel()).toHaveTextContent("Aleph found no table.Aleph stopped after following 3 functions.");
    expect(panel()).not.toHaveTextContent("more tables");
    await userEvent.click(screen.getByRole("button", { name: "The same as a table" }));
    const list = screen.getByRole("table", { name: "Endpoints and the tables they lead to" });
    expect(within(list).queryByRole("cell", { name: "(there can be more)" })).not.toBeInTheDocument();
    expect(within(list).getAllByRole("cell", { name: "none found" })).toHaveLength(4);

    await userEvent.click(screen.getByRole("switch", { name: "Count tests too" }));
    await waitFor(() => expect(sentences()[0]).toMatch(/^Aleph found no table in the code\./));
  });

  test("says of GET endpoints without a write only that none was found, and counts the rest of a long list", async () => {
    const tables = Array.from({ length: 12 }, (_, index) => ({ id: 100 + index, name: `t${index}`, holderName: "T", test: false }));
    const data = endpointsOf([endpoint(1, "GET", "/a"), endpoint(2, "PUT", "/b"), endpoint(3, "PATCH", "/c")], {
      tables,
      leads: [lead(2, 100, "WRITES"), lead(3, 100, "WRITES"), lead(2, 101, "WRITES", true)],
    });
    stubApi({ endpoints: data });
    renderPage();
    await tree();

    expect(sentences()).toEqual([
      "Endpoints that can lead to a table: 2 of 3. For the others Aleph found no table.",
      "Followed GET endpoints: 1. Aleph found no write behind any of them.",
      "PUT /b and others (1) can write the most tables that Aleph found, each 1.",
      expect.stringMatching(/^No endpoint outside test code is seen to lead to t2, .*t11\. Aleph may have missed a way, /),
    ]);
  });

  test("says what is possible beside what is sure", async () => {
    const data = endpointsOf([endpoint(1, "GET", "/a"), endpoint(2, "GET", "/b")], {
      leads: [lead(1, USERS, "WRITES"), lead(1, 72, "WRITES", true), lead(2, USERS, "WRITES", true)],
    });
    stubApi({ endpoints: data });
    renderPage();
    await tree();

    expect(sentences()).toContain("GET endpoints that can write a table: 1 of 2, for example GET /a. Possibly 1 more. Show only these");
    expect(sentences()).toContain("GET /a can write the most tables that Aleph found: 1. Possibly 1 more.");
    expect(cell("GET /a: can write 1 table, possibly 1 more")).toBeInTheDocument();
  });

  test("says what was left out of a cut answer, and what was not read", async () => {
    stubApi({
      endpoints: { ...SHOP_ENDPOINTS, totalEndpoints: 3000, truncated: true },
      revision: { files: { indexed: 1, syntaxErrors: 0, skipped: 0, noLanguage: 0, withoutReferences: 2 } },
    });
    renderPage("?revision=5&endpoint=99");
    await tree();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Only the first 8 of 3,000 endpoints are listed, and maybe not every table. What is said below is about what is listed. Dependencies are missing from indexed files whose references were not read: 2.",
    );
    expect(sentences().join()).not.toMatch(/seen to lead/);
    expect(panel()).toHaveTextContent("The endpoint in the address is not listed here");
  });

  test("says that only some tables are listed", async () => {
    stubApi({ endpoints: { ...SHOP_ENDPOINTS, truncated: true } });
    renderPage();
    await tree();
    expect(screen.getByRole("alert")).toHaveTextContent("Only 3 tables are listed: there are more.");
  });

  test("names the plugins that find endpoints where there is none", async () => {
    stubApi({ endpoints: endpointsOf([]) });
    renderPage();

    expect(
      await screen.findByText(
        "No endpoint was found in the code. Endpoints are found by these plugins: jakarta, ktor. Routes of other frameworks are not read. Endpoints in test code are not counted.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("switch", { name: "Count tests too" }));
    expect(await screen.findByText(/frameworks are not read\.$/)).toBeInTheDocument();
  });

  test("says that it could not be loaded", async () => {
    stubApi({ endpoints: jsonResponse(500, {}) });
    renderPage();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Count tests too" })).toBeInTheDocument();
  });

  test("drops the choice of another index and says so", async () => {
    stubApi();
    renderPage("?revision=4&endpoint=1&q=users");

    expect(await screen.findByText(/A newer index replaced/)).toBeInTheDocument();
    await waitFor(() => expect(address()).toBe("?revision=5&q=users"));
    await userEvent.click(within(screen.getByRole("alert")).getByRole("button", { name: "Close" }));
    expect(screen.queryByText(/A newer index replaced/)).not.toBeInTheDocument();
  });
});

test("drops the chosen endpoint when a newer index arrives, and says so", async () => {
  let head = currentRevision;
  stubApi({ current: () => head });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  renderPage("?revision=5&endpoint=1", client);
  await tree();
  expect(panel()).toHaveTextContent("GET /users");

  head = { ...currentRevision, id: 6 };
  await act(() => client.invalidateQueries({ queryKey: ["repositories"] }));

  await waitFor(() => expect(address()).toBe("?revision=6"));
  expect(screen.getByText("A newer index replaced the one in the address, so no endpoint or table is chosen.")).toBeInTheDocument();
  await tree();
  expect(panel()).toHaveTextContent("No endpoint chosen");
});

test("speaks Polish", async () => {
  await i18n.changeLanguage("pl");
  stubApi();
  renderPage("?revision=5&endpoint=1");

  expect(await screen.findByRole("treegrid", { name: /^Endpointy według ścieżki i metody/ })).toBeInTheDocument();
  expect(cell("GET /users: może zapisać 1 tabelę; może odczytać 1 tabelę")).toHaveAttribute("aria-pressed", "true");
  expect(cell("GET /health, tutaj 2 endpointy: Aleph nie znalazł tabeli")).toBeInTheDocument();
  expect(screen.getByRole("list", { name: "Co się wyróżnia" })).toHaveTextContent("Endpointy, które mogą prowadzić do tabeli: 6 z 8.");
  expect(screen.getByRole("complementary", { name: "Wybrany endpoint" })).toHaveTextContent("Może zapisać 1 tabelę; może odczytać 1 tabelę.");
});

const matrix = () => screen.findByRole("table", { name: /^Which endpoints lead to each table/ });
const tablePanel = () => screen.getByRole("complementary", { name: "The chosen table" });
const headings = (within_: HTMLElement) => within(within_).getAllByRole("heading").map((heading) => heading.textContent);
/** The text of each cell of one table's row, by column. */
const counted = (table: HTMLElement, name: string) =>
  [...within(table).getByRole("link", { name }).closest("tr")!.querySelectorAll("td")].map((one) => one.textContent);
const press = async (table: HTMLElement, name: string) => userEvent.click(within(table).getByRole("link", { name }));

describe("the picture by table", () => {
  test("is reached by the switch, and draws a row for each table and a column for each part of the paths", async () => {
    stubApi();
    renderPage();
    await tree();
    await userEvent.click(screen.getByRole("radio", { name: "By table" }));
    expect(screen.getByTestId("address")).toHaveAttribute("data-how", "PUSH");
    expect(address()).toBe("?revision=5&view=tables");

    const table = await matrix();
    expect(screen.queryByRole("treegrid")).not.toBeInTheDocument();
    expect(within(table).getAllByRole("columnheader").map((head) => head.textContent)).toEqual([
      "Table",
      "/users",
      "/health",
      "/…",
      "endpoints in all",
    ]);
    expect(within(table).getAllByRole("rowheader").map((head) => head.textContent)).toEqual(["users", "orders", "audit_log"]);
    expect(counted(table, "users")).toEqual([
      "2 endpoints can write it; 2 endpoints can read it",
      "",
      "1 endpoint can possibly read it",
      "5",
    ]);
    expect(counted(table, "orders")).toEqual(["2 endpoints can write it; 1 endpoint can read it, possibly 1 more", "", "", "4"]);
    expect(counted(table, "audit_log")).toEqual(["", "", "", "none"]);
    expect(within(table).getByTitle(/^users \/…: 1 endpoint can possibly read it$/)).toBeInTheDocument();
    expect(tablePanel()).toHaveTextContent("No table chosen");
    // The facts by table are repeated under it, and the filters hold here too.
    expect(screen.getByRole("switch", { name: "Only GET that can write" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "By path" }));
    expect(address()).toBe("?revision=5");
  });

  test("tells the endpoints that can write and read the chosen table, and shows the way of one", async () => {
    stubApi();
    renderPage("?revision=5&view=tables");
    const table = await matrix();
    await press(table, "users");
    expect(screen.getByTestId("address")).toHaveAttribute("data-how", "REPLACE");
    expect(address()).toBe("?revision=5&view=tables&table=71");
    expect(screen.getByText("Chosen table: users")).toHaveAttribute("role", "status");
    expect(within(table).getByRole("link", { name: "users" }).closest("tr")).toHaveAttribute("data-chosen");

    const side = tablePanel();
    expect(headings(side)).toEqual(["users", "Can be written by 2 endpoints", "Can be read by 2 endpoints, possibly 1 more"]);
    expect(within(side).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "POST /users1 step away",
      "DELETE /users/{id}1 step away",
      "ANY /…1 step away, possible",
      "GET /users1 step away",
      "GET /users/{id}1 step away",
    ]);
    expect(within(side).getByRole("link", { name: "Who reads and writes it" })).toHaveAttribute(
      "href",
      "/repositories/3/tables?revision=5&table=71",
    );
    await userEvent.click(within(side).getByRole("link", { name: "users" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");

    await userEvent.click(within(side).getByRole("link", { name: "DELETE /users/{id}" }));
    expect(screen.getByTestId("address")).toHaveAttribute("data-how", "PUSH");
    expect(address()).toBe("?revision=5&endpoint=4&table=71");
    await tree();
    expect(cell("DELETE /users/{id}: can write 2 tables")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "back" }));
    expect(address()).toBe("?revision=5&view=tables&table=71");
  });

  test("says where Aleph found no endpoint, and tells only possible ones as such", async () => {
    const endpoints = [endpoint(1, "GET", "/a"), endpoint(2, "PUT", "/a")];
    const leads = [{ ...lead(1, USERS, "READS", true), distance: 0 }, lead(2, USERS, "WRITES", true)];
    stubApi({ endpoints: endpointsOf(endpoints, { leads }) });
    renderPage("?revision=5&view=tables&table=71");
    await matrix();
    const side = tablePanel();
    expect(headings(side)).toEqual(["users", "Can possibly be written by 1 endpoint", "Can possibly be read by 1 endpoint"]);
    expect(side).toHaveTextContent("GET /ain the function that serves it, possible");
    expect(marks(side)).toEqual(["WRITES hollow", "READS hollow"]);

    const missed = "Aleph may have missed a way, for example when a table is passed to a shared helper.";
    // Both were found for this one, possibly at least.
    expect(tablePanel()).not.toHaveTextContent(missed);
    await press(await matrix(), "audit_log");
    expect(tablePanel()).toHaveTextContent(missed);
    expect(headings(tablePanel())).toEqual([
      "audit_log",
      "Aleph found no endpoint outside test code that can write it.",
      "Aleph found no endpoint outside test code that can read it.",
    ]);
    expect(marks(tablePanel())).toEqual([]);
  });

  test("counts what the filters let through, and says so", async () => {
    stubApi();
    renderPage("?revision=5&view=tables&table=71&write=on");
    const table = await matrix();
    const note = "Only the endpoints that match the filters are counted: 1 of 8.";
    expect(screen.getAllByText(note)).toHaveLength(2);
    expect(counted(table, "users")).toEqual(["1 endpoint can read it", "1"]);
    const written = "Among the counted endpoints, Aleph found none that can write it.";
    expect(headings(tablePanel())).toEqual(["users", written, "Can be read by 1 endpoint"]);

    await userEvent.click(screen.getByRole("textbox", { name: "Part of a path" }));
    await userEvent.paste("nothing");
    expect(screen.queryByRole("table", { name: /^Which endpoints lead to each table/ })).not.toBeInTheDocument();
    const card = screen.getByRole("region", { name: "Which endpoints lead to each table" });
    await userEvent.click(within(card).getByRole("button", { name: "Clear the filters" }));
    expect(address()).toBe("?revision=5&view=tables&table=71");
    expect(screen.queryByText(note)).not.toBeInTheDocument();
  });

  test("puts the focus in the new picture when what was pressed went with the old one", async () => {
    stubApi({ ways: SHOP_WAYS });
    renderPage("?revision=5&view=tables&table=71");
    const pictured = (name: string) => screen.getByRole("heading", { level: 3, name });
    const press = async (element: HTMLElement) => {
      element.focus();
      await userEvent.keyboard("{Enter}");
    };
    const aside = () => screen.getByRole("complementary", { name: "The chosen table" });
    await screen.findByRole("table", { name: /^Which endpoints lead to each table/ });

    // An endpoint of the table's panel: to its mark.
    await press(within(aside()).getByRole("link", { name: "GET /users" }));
    await waitFor(() => expect(cell(/^GET \/users:/)).toHaveFocus());

    // A table's name on the way: to the heading of the picture by table.
    await press(within(await screen.findByRole("list", { name: /^The way from / })).getByRole("link", { name: "orders" }));
    await waitFor(() => expect(pictured("Which endpoints lead to each table")).toHaveFocus());

    // The head of a column: to the heading of the picture by path, or the chosen mark where it is among them.
    await press(screen.getByRole("button", { name: "/health" }));
    await waitFor(() => expect(pictured("What each endpoint leads to")).toHaveFocus());

    // The switch stays, and so does the focus on it.
    const other = screen.getByRole("radio", { name: "By table" });
    await userEvent.click(other);
    await screen.findByRole("table", { name: /^Which endpoints lead to each table/ });
    expect(other).toHaveFocus();
  });

  test("shows the paths with a part in them from the head of its column", async () => {
    stubApi({ endpoints: endpointsOf([endpoint(1, "GET", "/"), endpoint(2, "GET", "/api/v1/notes/{id}")]) });
    renderPage("?revision=5&view=tables");
    const table = await matrix();
    // A path with no part of its own has a column and nothing to filter by.
    expect(within(table).getByRole("columnheader", { name: "/" }).querySelector("button")).toBeNull();
    await userEvent.click(within(table).getByRole("button", { name: "/notes" }));
    expect(screen.getByTestId("address")).toHaveAttribute("data-how", "PUSH");
    expect(address()).toBe("?revision=5&q=%2Fnotes");
    await tree();
  });

  test("warns that counts can be too low, and says when the table of the address is not listed", async () => {
    stubApi({ endpoints: endpointsOf([endpoint(1, "GET", "/a", { cut: true })]) });
    renderPage("?revision=5&view=tables&table=999");
    await matrix();
    const note = "The counts can be too low: Aleph did not follow every endpoint to the end.";
    expect(screen.getByText(note)).toBeInTheDocument();
    expect(tablePanel()).toHaveTextContent("The table in the address is not listed here");

    await press(await matrix(), "users");
    expect(within(tablePanel()).getByText(note)).toBeInTheDocument();
  });

  test("claims no more than was counted: a cut list, or tests counted too", async () => {
    stubApi({ endpoints: endpointsOf([endpoint(1, "GET", "/a")], { totalEndpoints: 3, truncated: true }) });
    const first = renderPage("?revision=5&view=tables&table=71");
    await matrix();
    expect(headings(tablePanel())[1]).toBe("Among the counted endpoints, Aleph found none that can write it.");
    first.unmount();

    stubApi({ endpoints: endpointsOf([endpoint(1, "GET", "/a")]) });
    renderPage("?revision=5&view=tables&table=71");
    await matrix();
    await userEvent.click(screen.getByRole("switch", { name: "Count tests too" }));
    await waitFor(() => expect(headings(tablePanel())[1]).toBe("Aleph found no endpoint that can write it."));
  });

  test("drops the table of another revision, and says so", async () => {
    stubApi();
    renderPage("?revision=4&view=tables&table=71");
    expect(await screen.findByText(/so no endpoint or table is chosen/)).toBeInTheDocument();
    await waitFor(() => expect(address()).toBe("?revision=5&view=tables"));
  });

  test("says why there is nothing to draw where no table is declared, and offers no filter there", async () => {
    stubApi({ endpoints: { ...SHOP_ENDPOINTS, tables: [], leads: [] } });
    renderPage("?revision=5&view=tables");
    expect(await screen.findByText(/^No table was found in the code\./)).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Part of a path" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Which endpoints lead to each table" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "By path" }));
    await tree();
    expect(screen.getByRole("textbox", { name: "Part of a path" })).toBeInTheDocument();
  });

  test("pages the columns, sums the rest, and moves between the names with the arrow keys", async () => {
    const endpoints = Array.from({ length: 26 }, (_, id) => endpoint(id, "GET", `/p${String(id).padStart(2, "0")}`));
    stubApi({ endpoints: endpointsOf(endpoints, { leads: endpoints.map((one) => lead(one.id, USERS, "READS")) }) });
    renderPage("?revision=5&view=tables");
    const table = await matrix();
    expect(screen.getByText("Parts 1–24 of 26")).toBeInTheDocument();
    expect(within(table).getByRole("columnheader", { name: "in 2 other parts" })).toBeInTheDocument();
    expect(counted(table, "users").slice(-2)).toEqual(["2 endpoints can read it", "26"]);
    expect(counted(table, "orders").slice(-2)).toEqual(["", "none"]);

    const first = within(table).getByRole("button", { name: "/p00" });
    act(() => first.focus());
    await userEvent.keyboard("{ArrowRight}");
    expect(within(table).getByRole("button", { name: "/p01" })).toHaveFocus();
    await userEvent.keyboard("{Control>}{ArrowDown}{/Control}{Home}{ArrowDown}");
    expect(within(table).getByRole("link", { name: "users" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}x");
    expect(within(table).getByRole("link", { name: "audit_log" })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole("region", { name: "Tables and the first parts of paths" }), { key: "ArrowUp" });

    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("Parts 25–26 of 26")).toBeInTheDocument();
  });

  test("pages by the room there is, keeping the first column shown, with no pager where all fit", async () => {
    const observed: { node: Element; resize: (width: number) => void }[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        notify: ResizeObserverCallback;
        constructor(notify: ResizeObserverCallback) {
          this.notify = notify;
        }
        observe(node: Element) {
          const resize = (width: number) =>
            this.notify([{ borderBoxSize: [{ inlineSize: width, blockSize: 100 }], contentRect: {} } as unknown as ResizeObserverEntry], this);
          observed.push({ node, resize });
        }
        unobserve() {}
        disconnect() {}
      },
    );
    const endpoints = Array.from({ length: 14 }, (_, id) => endpoint(id, "GET", `/p${String(id).padStart(2, "0")}`));
    stubApi({ endpoints: endpointsOf(endpoints, { leads: endpoints.map((one) => lead(one.id, USERS, "READS")) }) });
    renderPage("?revision=5&view=tables");
    const table = await matrix();
    const region = screen.getByRole("region", { name: "Tables and the first parts of paths" });
    // Names of 15rem and columns of 2.125rem, at 16 pixels: this is room for `columns` of them.
    const resize = (columns: number) =>
      act(() => observed.filter((one) => one.node === region.parentElement).at(-1)!.resize(240 + columns * 34));
    const heads = () => within(table).queryAllByRole("button", { name: /^\/p/ }).map((head) => head.textContent);

    // Ten have room: eight parts, the rest and all.
    resize(10);
    await waitFor(() => expect(screen.getByText("Parts 1–8 of 14")).toBeInTheDocument());
    expect(within(table).getByRole("columnheader", { name: "in 6 other parts" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(heads()[0]).toBe("/p08");

    // Narrower: the page that holds the first column shown.
    resize(8);
    await waitFor(() => expect(screen.getByText("Parts 7–12 of 14")).toBeInTheDocument());
    expect(heads()).toContain("/p08");

    // Wider than them all: every part, and neither a pager nor a column of the rest.
    resize(15);
    await waitFor(() => expect(heads()).toHaveLength(14));
    expect(screen.queryByRole("navigation", { name: "Pages of path parts" })).not.toBeInTheDocument();
    expect(within(table).queryByRole("columnheader", { name: /other part/ })).not.toBeInTheDocument();
  });

  test("names the module of an endpoint where there is more than one, in Polish too", async () => {
    await i18n.changeLanguage("pl");
    const endpoints = [endpoint(1, "GET", "/a"), endpoint(2, "GET", "/b", { moduleId: 2 })];
    const modules = [
      { id: 1, name: "web" },
      { id: 2, name: "api" },
    ];
    stubApi({ endpoints: endpointsOf(endpoints, { modules, leads: endpoints.map((one) => lead(one.id, USERS, "WRITES")) }) });
    renderPage("?revision=5&view=tables&table=71");
    const side = await screen.findByRole("complementary", { name: "Wybrana tabela" });
    expect(headings(side)).toEqual([
      "users",
      "Mogą ją zapisać 2 endpointy",
      "Aleph nie znalazł poza kodem testów endpointu, który może ją odczytać.",
    ]);
    expect(within(side).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "GET /a1 krok dalejweb",
      "GET /b1 krok dalejapi",
    ]);
  });
});
