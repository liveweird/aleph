import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";
import i18n from "../i18n";
import userEvent from "@testing-library/user-event";
import type { FileGroups } from "../api/fileGroups";
import { fileGroup, fileGroups, groupedFile } from "../test/fileGroups";
import { repositoryResponse, revisionResponse } from "../test/fixtures";
import { elementDetail, elementRef, graphNode, graphResponse, kindList, revisionSummary } from "../test/graphApi";
import { jsonResponse, mockFetch, type MockRoute } from "../test/http";
import { fireEvent, renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsUser } from "../test/session";
import RepositoryGraph from "./RepositoryGraph";

vi.mock("@xyflow/react", () => import("../test/reactFlowStub"));
vi.mock("../components/QueryEditor", () => import("../test/queryEditorStub"));
vi.mock("../components/ElementDrawer", () => ({
  default: ({ elementId, onClose }: { elementId: number; onClose: () => void }) => (
    <div role="dialog" aria-label={`element ${elementId}`}>
      <button type="button" onClick={onClose}>
        Close
      </button>
    </div>
  ),
}));

let server: {
  repository: () => number;
  groups: (query: URLSearchParams, revision: number) => Response | Promise<Response>;
  revision: (id: number) => Response;
  element: (id: number) => Response;
};
/** What was asked of the groups, and of the graph. */
let asked: URLSearchParams[];
let graphs: number;

const query = (url: string) => new URLSearchParams(url.split("?")[1]);
const grouped = (id = 8, over: Parameters<typeof revisionResponse>[0] = {}) =>
  jsonResponse(200, revisionResponse({ id, components: [{ component: "groups", version: "1" }], ...over }));

const routes: MockRoute[] = [
  {
    match: "/api/v1/repositories/3",
    respond: () => jsonResponse(200, repositoryResponse({ currentRevision: revisionSummary(server.repository()) })),
  },
  { match: "/api/v1/kinds", respond: () => jsonResponse(200, kindList()) },
  { match: /\/api\/v1\/revisions\/\d+$/, respond: (url) => server.revision(Number(url.split("/").at(-1))) },
  {
    match: /\/api\/v1\/revisions\/\d+\/graph\?/,
    respond: () => {
      graphs += 1;
      return jsonResponse(200, graphResponse({ nodes: [graphNode(1, { name: "app.http" })] }));
    },
  },
  {
    match: /\/api\/v1\/revisions\/\d+\/file-groups\?/,
    respond: (url) => {
      asked.push(query(url));
      return server.groups(query(url), Number(url.split("/")[4]));
    },
  },
  { match: /\/api\/v1\/revisions\/\d+\/elements\/\d+$/, respond: (url) => server.element(Number(url.split("/").at(-1))) },
];

function Address() {
  const { search } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output data-testid="address">{search}</output>
      <button type="button" onClick={() => void navigate(-1)}>
        browser back
      </button>
    </>
  );
}

const renderPage = (search = "?revision=8&view=groups") =>
  renderWithProviders(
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
    { route: `/repositories/3/graph${search}` },
  );

/** The router moves in a transition, which may commit after what the page shows at once. */
const expectAddress = (expected: string) =>
  waitFor(() => expect(new URLSearchParams(screen.getByTestId("address").textContent!).toString()).toBe(expected));
const picture = () => screen.findByRole("group", { name: /^Files in groups/ });
const square = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name.replace(".", "\\.")}, `) });
const headings = () => screen.getAllByRole("heading", { level: 3 }).map((one) => one.textContent);
const radio = (name: string) => screen.getByRole("radio", { name });
const legend = () => screen.getByRole("list", { name: "What the squares mean" });
const coloured = () => within(legend()).queryAllByRole("button").map((one) => one.textContent);
const scopePath = () => screen.getByRole("navigation", { name: "Scope" });
const current = () => scopePath().querySelector('[aria-current="location"]')?.textContent;

beforeEach(() => {
  signInAsUser();
  asked = [];
  graphs = 0;
  server = {
    repository: () => 8,
    groups: (params) => jsonResponse(200, fileGroups({ grain: params.get("grain") as FileGroups["grain"] })),
    revision: (id) => grouped(id),
    element: (id) => jsonResponse(200, elementDetail(id, { name: `dev.shop.pay${id}`, ancestors: [elementRef(2, { name: "app" })] })),
  };
  vi.stubGlobal("fetch", mockFetch(routes));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** A response that is given when the test says so. */
function held() {
  let give!: (body: FileGroups) => void;
  const response = new Promise<Response>((resolve) => (give = (body) => resolve(jsonResponse(200, body))));
  return { response, give };
}

describe("the groups on the graph page", () => {
  test("are chosen beside the breadcrumbs, which keeps the scope and the keyboard's place", async () => {
    renderPage("?revision=8&level=FILE&scope=4");
    await waitFor(() => expect(graphs).toBe(1));
    expect(radio("Dependencies")).toBeChecked();
    expect(asked).toHaveLength(0);

    await userEvent.click(radio("Groups"));

    await picture();
    await expectAddress("revision=8&view=groups&scope=4");
    expect(asked[0].toString()).toBe("grain=COARSE&scopeId=4");
    expect(radio("Groups")).toBeChecked();
    expect(radio("Groups")).toHaveFocus();
    // Inside a place the files stand by package.
    expect(radio("Package")).toBeChecked();
    expect(screen.queryByRole("radiogroup", { name: "Level" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Filters/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Mark" })).not.toBeInTheDocument();

    await userEvent.click(radio("Dependencies"));
    expect(await screen.findByRole("radiogroup", { name: "Level" })).toBeInTheDocument();
    expect(radio("Dependencies")).toHaveFocus();
    await waitFor(() => expect(new URLSearchParams(screen.getByTestId("address").textContent!).get("scope")).toBe("4"));
    expect(screen.getByTestId("address").textContent).not.toContain("view");
  });

  test("say how many files stand in how many groups, and draw one box for each", async () => {
    renderPage();
    await picture();

    expect(screen.getByText("15 files from 5 packages, in 2 groups.")).toBeInTheDocument();
    expect(headings()).toEqual(["cart, order 8 files", "around Money.kt 3 files", "Not settled 2 files", "Tied to no other file 2 files"]);
    expect(screen.getByRole("button", { name: "cart 4" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/4 other packages/)).toBeInTheDocument();
    expect(square("Item.kt")).toHaveAccessibleName("Item.kt, package dev.shop.cart, group cart, order, not steady in its group");
    expect(square("Item.kt")).toHaveAttribute("data-hollow", "true");
    expect(square("Basket.kt")).not.toHaveAttribute("data-hollow");
    expect(square("Money.kt")).toHaveAccessibleName("Money.kt, package dev.shop.pay, group around Money.kt");
    expect(square("Alone.kt")).toHaveAccessibleName("Alone.kt, package dev.shop.mail, Tied to no other file");
    expect(square("Main.kt")).toHaveAccessibleName("Main.kt, No package, Tied to no other file");
  });

  test("say what was left out and that only the most connected files are drawn", async () => {
    server.groups = () =>
      jsonResponse(200, fileGroups({ truncated: true, totalFiles: 5000, leftOut: { test: 40, generated: 1 } }));
    renderPage();

    expect(
      await screen.findByText(/Only the 15 most connected of 5,000 files are drawn\. Left out: 40 test files, 1 generated file\./),
    ).toBeInTheDocument();
  });

  test("stand by package when asked, and go into one by its button or a double click", async () => {
    renderPage();
    await picture();

    await userEvent.click(radio("Package"));
    await expectAddress("revision=8&view=groups&by=package");
    expect(headings()).toEqual(["cart 4", "pay 4", "db 3", "mail 2", "web 1", "No package 1 file"]);
    expect(asked).toHaveLength(1);

    await userEvent.click(screen.getByRole("button", { name: "Go into dev.shop.pay" }));
    await expectAddress("revision=8&view=groups&by=package&scope=104");
    await waitFor(() => expect(current()).toBe("dev.shop.pay104"));
    await waitFor(() => expect(document.activeElement).toHaveAttribute("aria-current", "location"));
    expect(asked.at(-1)!.get("scopeId")).toBe("104");

    await userEvent.click(within(scopePath()).getByRole("button", { name: "Whole repository" }));
    await expectAddress("revision=8&view=groups&by=package");
    await picture();
    // The package the graph stands in is not offered again.
    await userEvent.dblClick(within(screen.getAllByRole("heading", { level: 3 })[0]).getByRole("button"));
    await expectAddress("revision=8&view=groups&by=package&scope=101");
    await picture();
    expect(screen.queryByRole("button", { name: "Go into dev.shop.cart" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "browser back" }));
    await expectAddress("revision=8&view=groups&by=package");
  });

  test("keep the chosen grouping wherever the scope moves", async () => {
    renderPage("?revision=8&view=groups&scope=4");
    await picture();
    expect(radio("Package")).toBeChecked();
    await userEvent.click(radio("Coupling"));
    await expectAddress("revision=8&view=groups&by=coupling&scope=4");
    await userEvent.click(within(scopePath()).getByRole("button", { name: "Whole repository" }));
    await expectAddress("revision=8&view=groups&by=coupling");
    expect(radio("Coupling")).toBeChecked();
    // Chosen where it was the place's own, it is still there inside a package.
    await userEvent.click(radio("Package"));
    await userEvent.click(radio("Coupling"));
    await picture();
    await userEvent.click(radio("Package"));
    await userEvent.click(await screen.findByRole("button", { name: "Go into dev.shop.pay" }));
    await expectAddress("revision=8&view=groups&by=package&scope=104");
  });

  test.each([
    ["a method", "CALLABLE" as const],
    ["a class", "TYPE" as const],
  ])("stand on the file of %s that is the scope", async (_, category) => {
    server.element = (id) =>
      jsonResponse(
        200,
        id === 30
          ? elementDetail(30, { name: "Cart.kt", category: "FILE", ancestors: [elementRef(2, { name: "app" })] })
          : elementDetail(id, { name: "inner", category, ancestors: [elementRef(2, { name: "app" }), elementRef(30, { name: "Cart.kt", category: "FILE" })] }),
      );
    renderPage("?revision=8&level=MEMBER&scope=55");
    await waitFor(() => expect(graphs).toBe(1));

    await userEvent.click(radio("Groups"));

    await picture();
    await expectAddress("revision=8&view=groups&scope=30");
    expect(current()).toBe("Cart.kt");
    expect(asked.map((one) => one.get("scopeId"))).toEqual(["30"]);
    expect(radio("Groups")).toHaveFocus();
  });

  test("stand at the top where the scope lies in no file", async () => {
    server.element = (id) => jsonResponse(200, elementDetail(id, { category: "TYPE" }));
    renderPage("?revision=8&view=groups&scope=55");
    await picture();
    await expectAddress("revision=8&view=groups");
    expect(asked.map((one) => one.get("scopeId"))).toEqual([null]);
  });

  test("do not show the picture of one place while the next is loading", async () => {
    renderPage();
    await picture();
    await userEvent.click(radio("Package"));
    const next = held();
    server.groups = () => next.response;

    await userEvent.click(screen.getByRole("button", { name: "Go into dev.shop.pay" }));

    expect(await screen.findByRole("status", { name: "Loading…" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /^Files in groups/ })).not.toBeInTheDocument();
    next.give(fileGroups());
    expect(await picture()).toBeInTheDocument();
  });

  test("keep the picture, dimmed, while another grain is loading", async () => {
    renderPage();
    const drawn = await picture();
    const dimmed = () => drawn.closest<HTMLElement>('[style*="opacity"]');
    expect(dimmed()).toBeNull();
    const next = held();
    server.groups = () => next.response;

    await userEvent.click(radio("More"));
    await expectAddress("revision=8&view=groups&grain=FINE");

    await waitFor(() => expect(dimmed()).not.toBeNull());
    expect(drawn).toBeInTheDocument();
    next.give(fileGroups({ grain: "FINE" }));
    await waitFor(async () => expect((await picture()).closest('[style*="opacity"]')).toBeNull());
  });

  test("move on to a newer index that replaced the one under the open page", async () => {
    renderPage("?revision=8&view=groups");
    await picture();
    server.repository = () => 9;
    server.groups = (params, revision) =>
      revision === 8 ? jsonResponse(404, {}) : jsonResponse(200, fileGroups({ grain: params.get("grain") as "FINE" }));

    await userEvent.click(radio("More"));

    await expectAddress("revision=9&view=groups&grain=FINE");
    expect(await screen.findByText(/A newer index replaced the one in the address/)).toBeInTheDocument();
    expect(await picture()).toBeInTheDocument();
    // A choice made in the picture puts the notice away.
    await userEvent.click(radio("Fewer"));
    expect(screen.queryByText(/A newer index replaced/)).not.toBeInTheDocument();
  });

  test("ask which index is current when the summary of the revision is gone", async () => {
    let asks = 0;
    server.repository = () => (++asks === 1 ? 8 : 9);
    server.revision = (id) => (id === 8 ? jsonResponse(404, {}) : grouped(9));
    renderPage("?view=groups");
    expect(await picture()).toBeInTheDocument();
    await expectAddress("revision=9&view=groups");
    await userEvent.click(radio("Package"));
    expect(screen.queryByText(/A newer index replaced/)).not.toBeInTheDocument();
  });

  test("give way to the picture of a query, and come back when it is cleared", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch([
        { method: "POST", match: "/api/v1/query/check", respond: () => jsonResponse(200, { diagnostics: [], absence: false, measures: [] }) },
        {
          method: "POST",
          match: /\/query\/graph\?/,
          respond: () =>
            jsonResponse(200, {
              nodes: [graphNode(5, { name: "Order" })],
              edges: [],
              totalNodes: 1,
              truncated: false,
              edgesTruncated: false,
              edgesCounted: true,
              leftOut: { external: 0, test: 0 },
              references: 0,
              unresolved: 0,
            }),
        },
        ...routes,
      ]),
    );
    renderPage("?revision=8&view=groups&by=package");
    await picture();

    await userEvent.click(screen.getByRole("button", { name: "Query" }));
    await userEvent.type(await screen.findByRole("textbox", { name: "Query" }), "MATCH (a:type) RETURN a");
    await userEvent.click(screen.getByRole("button", { name: "Run" }));

    expect(await screen.findByRole("button", { name: /^Order / })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Groups" })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /^Files in groups/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Clear" }));

    await picture();
    expect(radio("Groups")).toBeChecked();
    expect(radio("Package")).toBeChecked();
    await expectAddress("revision=8&view=groups&by=package");
  });

  test("tell two packages of one name apart everywhere", async () => {
    const data = fileGroups();
    server.groups = () =>
      jsonResponse(200, {
        ...data,
        packages: data.packages.map((one) =>
          one.id === 101 || one.id === 104
            ? { id: one.id, name: "dev.shop.cart", qualifiedName: "dev.shop.cart", module: one.id === 101 ? ":server" : ":web" }
            : one,
        ),
      });
    renderPage();
    await picture();

    expect(screen.getByRole("button", { name: "cart · :server 4" })).toHaveAttribute("title", "Take the colour away from dev.shop.cart · :server");
    expect(screen.getByRole("button", { name: "cart · :web 3" })).toBeInTheDocument();
    expect(coloured()).toEqual(["cart · :server", "cart · :web", "db"]);
    expect(square("Checkout.kt")).toHaveAccessibleName("Checkout.kt, package dev.shop.cart · :web, group cart, order");
    await userEvent.hover(square("Cart.kt"));
    expect(screen.getByRole("tooltip")).toHaveTextContent("package dev.shop.cart · :server");

    await userEvent.click(screen.getByRole("button", { name: "The same as a table" }));
    expect(screen.getByRole("table")).toHaveTextContent("dev.shop.cart · :server 4, dev.shop.db 1, dev.shop.mail 1, dev.shop.cart · :web 1");

    await userEvent.click(radio("Package"));
    expect(headings().slice(0, 2)).toEqual(["cart · :server 4", "cart · :web 4"]);
    expect(screen.getByRole("button", { name: "Go into dev.shop.cart · :server" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go into dev.shop.cart · :web" })).toBeInTheDocument();
  });

  test("move the keyboard on when a colour is taken away in the legend", async () => {
    renderPage();
    const drawn = await picture();
    const inLegend = (name: string) => within(legend()).getByRole("button", { name });

    inLegend("cart").focus();
    await userEvent.keyboard("{Enter}");
    expect(coloured()).toEqual(["pay", "db"]);
    expect(inLegend("pay")).toHaveFocus();

    inLegend("db").focus();
    await userEvent.keyboard("{Enter}");
    expect(coloured()).toEqual(["pay"]);
    // No button after it: the picture's one stop.
    expect(document.activeElement).toBe(drawn.querySelector('[data-place][tabindex="0"]'));

    await userEvent.click(inLegend("pay"));
    expect(coloured()).toEqual([]);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  test("say how many files were read without their references", async () => {
    server.revision = () => grouped(8, { files: { indexed: 110, syntaxErrors: 4, skipped: 0, noLanguage: 0, withoutReferences: 3 } });
    renderPage();
    expect(
      await screen.findByText(/Dependencies are missing from indexed files whose references were not read: 3\./),
    ).toBeInTheDocument();
  });

  test("write out what cannot be seen in headings, legend, hint and table", async () => {
    const hidden = "\u202E";
    const data = fileGroups();
    server.groups = () =>
      jsonResponse(200, {
        ...data,
        groups: [
          fileGroup(0, { words: [`ca${hidden}rt`] }),
          fileGroup(1, { words: [], centralFile: { id: 9, name: `Mo${hidden}ney.kt` } }),
          data.groups[2],
        ],
        packages: data.packages.map((one) => (one.id === 101 ? { ...one, name: `dev.shop.ca${hidden}rt` } : one)),
        files: data.files.map((one) => (one.id === 2 ? { ...one, name: `Or${hidden}der.kt` } : one)),
      });
    renderPage();
    await picture();

    expect(headings().slice(0, 2)).toEqual(["ca\\u202Ert 8 files", "around Mo\\u202Eney.kt 3 files"]);
    expect(coloured()[0]).toBe("ca\\u202Ert");
    await userEvent.hover(square("Cart.kt"));
    const hint = screen.getByRole("tooltip");
    expect(hint).toHaveTextContent("package dev.shop.ca\\u202Ert");
    expect(hint).toHaveTextContent("group ca\\u202Ert");
    expect(hint).toHaveTextContent("Closest: Or\\u202Eder.kt");
    await userEvent.click(screen.getByRole("button", { name: "The same as a table" }));
    expect(screen.getByRole("table")).toHaveTextContent("around Mo\\u202Eney.kt");
    expect(screen.getByRole("table")).toHaveTextContent("dev.shop.ca\\u202Ert 4");
    expect(document.body.textContent).not.toContain(hidden);
  });

  test("are worded in Polish too", async () => {
    await i18n.changeLanguage("pl");
    renderPage();
    expect(await screen.findByRole("button", { name: /^Item\.kt, .*, niepewny w swojej grupie$/ })).toBeInTheDocument();
  });

  test("are fewer or more as chosen, which the address keeps", async () => {
    renderPage();
    await picture();

    await userEvent.click(radio("More"));
    await expectAddress("revision=8&view=groups&grain=FINE");
    await waitFor(() => expect(asked.at(-1)!.get("grain")).toBe("FINE"));

    await userEvent.click(screen.getByRole("button", { name: "browser back" }));
    await expectAddress("revision=8&view=groups");
    expect(radio("Fewer")).toBeChecked();
  });

  test("give three packages a colour, which a click on a name gives and takes away", async () => {
    renderPage();
    await picture();
    expect(coloured()).toEqual(["cart", "pay", "db"]);
    expect(square("Cart.kt")).toHaveAttribute("data-hue", "0");
    expect(square("Page.kt")).toHaveAttribute("data-hue", "rest");

    // A fourth takes the place of the oldest, and the others keep theirs.
    await userEvent.click(radio("Package"));
    await userEvent.click(screen.getByRole("button", { name: "web 1" }));
    expect(square("Page.kt")).toHaveAttribute("data-hue", "0");
    expect(square("Cart.kt")).toHaveAttribute("data-hue", "rest");
    expect(square("Money.kt")).toHaveAttribute("data-hue", "1");
    expect(coloured()).toEqual(["web", "pay", "db"]);

    await userEvent.click(within(legend()).getByRole("button", { name: "pay" }));
    expect(coloured()).toEqual(["web", "db"]);
    expect(square("Money.kt")).toHaveAttribute("data-hue", "rest");
    expect(screen.getByRole("button", { name: "pay 4" })).toHaveAttribute("aria-pressed", "false");
  });

  test("say of a square pointed at what it is and light the files tied to it", async () => {
    renderPage();
    const drawn = await picture();

    await userEvent.hover(square("Cart.kt"));
    const hint = screen.getByRole("tooltip");
    expect(hint).toHaveTextContent("Cart.kt");
    expect(hint).toHaveTextContent("package dev.shop.cart");
    expect(hint).toHaveTextContent("group cart, order, together in 100% of the runs");
    expect(hint).toHaveTextContent("Closest: Order.kt, Item.kt, Checkout.kt, Money.kt");
    expect(square("Cart.kt")).toHaveAttribute("aria-describedby", hint.id);
    expect(drawn).toHaveAttribute("data-hot", "true");
    expect(square("Order.kt")).toHaveAttribute("data-on", "true");
    expect(square("Store.kt")).toHaveAttribute("data-on", "true");
    expect(square("Page.kt")).not.toHaveAttribute("data-on");

    await userEvent.hover(square("Alone.kt"));
    expect(screen.getByRole("tooltip")).toHaveTextContent("Tied to no other file");
    expect(screen.getByRole("tooltip")).not.toHaveTextContent("Closest");
    expect(square("Order.kt")).not.toHaveAttribute("data-on");
    await userEvent.hover(square("Main.kt"));
    expect(screen.getByRole("tooltip")).toHaveTextContent("No package");

    await userEvent.unhover(square("Main.kt"));
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(drawn).not.toHaveAttribute("data-hot");
  });

  test("turn the hint where the window or the picture ends", async () => {
    renderPage();
    const drawn = await picture();
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return this === drawn ? new DOMRect(0, 0, 400, 900) : new DOMRect(300, window.innerHeight - 20, 16, 16);
    });
    await userEvent.hover(square("Cart.kt"));
    expect(screen.getByRole("tooltip").style.right).toBe("84px");
    expect(screen.getByRole("tooltip").style.bottom).not.toBe("");
  });

  test("open a file's panel by a click, and give the focus back", async () => {
    renderPage();
    await picture();
    await userEvent.click(square("Order.kt"));
    expect(screen.getByRole("dialog", { name: "element 2" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(square("Order.kt")).toHaveFocus());
  });

  test("are one stop for the Tab key, moved through by the arrows", async () => {
    renderPage();
    const drawn = await picture();
    const places = () => [...drawn.querySelectorAll<HTMLElement>("[data-place]")];
    const stops = () => places().filter((place) => place.tabIndex === 0);
    expect(stops()).toEqual([places()[0]]);
    // In a row, in the order of the page.
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return new DOMRect(places().indexOf(this) * 20, 0, 16, 16);
    });

    places()[0].focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(places()[1]).toHaveFocus();
    expect(stops()).toEqual([places()[1]]);
    // The first is the package's name: on a square the hint follows the keyboard.
    expect(places()[1]).toHaveAccessibleName(/^Cart\.kt,/);
    expect(screen.getByRole("tooltip")).toHaveTextContent("Cart.kt");

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    await userEvent.keyboard("{ArrowUp}");
    expect(places()[1]).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("dialog", { name: "element 1" })).toBeInTheDocument();
  });

  test("leave the arrows alone outside a place", async () => {
    renderPage();
    const drawn = await picture();
    expect(fireEvent.keyDown(drawn, { key: "ArrowRight" })).toBe(true);
    fireEvent.focus(drawn);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  test("are the same as a table, closed until asked for", async () => {
    renderPage();
    await picture();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "The same as a table" }));
    const rows = within(screen.getByRole("table", { name: "Groups as a table" })).getAllByRole("row");
    // The packages lead to their pages, and so does the file a group is named after; a group's words are no element.
    const table = within(screen.getByRole("table", { name: "Groups as a table" }));
    for (const name of ["Money.kt", "dev.shop.cart"]) {
      expect(table.getAllByRole("link", { name })[0].getAttribute("href")).toMatch(/\/element\?revision=\d+&id=\d+$/);
    }
    expect(table.queryByRole("link", { name: /order/ })).not.toBeInTheDocument();
    expect(rows.map((row) => row.textContent).slice(1)).toEqual([
      "cart, order887%dev.shop.cart 4, dev.shop.db 1, dev.shop.mail 1, dev.shop.pay 1, dev.shop.web 1",
      "around Money.kt3100%dev.shop.pay 3",
      "Not settled250%dev.shop.db 2",
      "Tied to no other file2–dev.shop.mail 1, No package 1",
    ]);
  });

  test("name no group that is not settled, however many there are", async () => {
    renderPage();
    await picture();
    expect(square("Rows.kt")).toHaveAccessibleName("Rows.kt, package dev.shop.db, Not settled");
    await userEvent.hover(square("Pool.kt"));
    expect(screen.getByRole("tooltip")).toHaveTextContent("Not settled, together in 40% of the runs");
    expect(screen.queryByText(/misc/)).not.toBeInTheDocument();
  });

  test("tell two groups of the same words apart, in the boxes, on the squares and in the table", async () => {
    const data = fileGroups();
    server.groups = () =>
      jsonResponse(200, {
        ...data,
        groups: [
          fileGroup(0, { words: ["feedback"], centralFile: { id: 1, name: "Cart.kt" } }),
          fileGroup(1, { words: ["feedback"], centralFile: { id: 9, name: "Money.kt" } }),
          data.groups[2],
        ],
      });
    renderPage();
    await picture();

    expect(headings().slice(0, 2)).toEqual(["feedback (around Cart.kt) 8 files", "feedback (around Money.kt) 3 files"]);
    expect(square("Money.kt")).toHaveAccessibleName("Money.kt, package dev.shop.pay, group feedback (around Money.kt)");
    await userEvent.hover(square("Cart.kt"));
    expect(screen.getByRole("tooltip")).toHaveTextContent("group feedback (around Cart.kt), together in 100% of the runs");
    await userEvent.click(screen.getByRole("button", { name: "The same as a table" }));
    // The first cell of each row: its names are isolated elements, which a name computed from them spaces apart.
    const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
    expect(rows.map((row) => row.firstElementChild!.textContent)).toEqual([
      "feedback (around Cart.kt)",
      "feedback (around Money.kt)",
      "Not settled",
      "Tied to no other file",
    ]);
  });

  test("number groups that read the same even by their most tied file", async () => {
    const data = fileGroups();
    const same = { words: [], centralFile: { id: 1, name: "index.ts" } };
    server.groups = () => jsonResponse(200, { ...data, groups: [fileGroup(0, same), fileGroup(1, same), data.groups[2]] });
    renderPage();
    await picture();
    expect(headings().slice(0, 2)).toEqual(["around index.ts, 1 8 files", "around index.ts, 2 3 files"]);
    expect(square("Money.kt")).toHaveAccessibleName("Money.kt, package dev.shop.pay, group around index.ts, 2");
  });

  test("write out what cannot be seen in a name", async () => {
    server.groups = () =>
      jsonResponse(200, fileGroups({ files: [groupedFile(1, "A‮tk.kt")] }));
    renderPage();
    await picture();
    expect(screen.getByRole("button", { name: /^A\\u202Etk\.kt, / })).toBeInTheDocument();
  });

  test("say that an index was made before files were grouped, and ask for no groups", async () => {
    server.revision = () => jsonResponse(200, revisionResponse({ id: 8 }));
    renderPage();
    expect(
      await screen.findByText("The files of this index were not grouped. Index again to see groups."),
    ).toBeInTheDocument();
    expect(asked).toHaveLength(0);
    expect(screen.queryByRole("radio", { name: "Coupling" })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Fewer" })).not.toBeInTheDocument();
  });

  test("say that there is no file here, and what was left out", async () => {
    server.groups = () => jsonResponse(200, fileGroups({ files: [], groups: [], packages: [], ties: [], leftOut: { test: 3, generated: 0 } }));
    renderPage();
    expect(await screen.findByText("No file of product code here.")).toBeInTheDocument();
    expect(screen.getByText("Left out: 3 test files.")).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Coupling" })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Fewer" })).not.toBeInTheDocument();
  });

  test.each([
    ["the groups", () => (server.groups = () => jsonResponse(500, {}))],
    ["the revision", () => (server.revision = () => jsonResponse(500, {}))],
  ])("say that %s could not be loaded", async (_, fail) => {
    fail();
    renderPage();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /^Files in groups/ })).not.toBeInTheDocument();
  });

  test("start from the top for an address of another index, and say so", async () => {
    renderPage("?revision=5&view=groups&by=package&scope=4");
    await picture();
    await expectAddress("revision=8&view=groups&by=package");
    expect(screen.getByText("A newer index replaced the one in the address, so the graph starts from the top.")).toBeInTheDocument();
    expect(asked.at(-1)!.has("scopeId")).toBe(false);
    await userEvent.click(within(screen.getByRole("alert")).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("start from the top for a place the index does not have, and say so", async () => {
    server.element = () => jsonResponse(404, {});
    renderPage("?revision=8&view=groups&scope=404");
    expect(
      await screen.findByText("That place is not in this index, so the graph starts from the top."),
    ).toBeInTheDocument();
    await expectAddress("revision=8&view=groups");
    await picture();
  });
});
