import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import type { Tables, TableUses } from "../api/tables";
import type { Revision } from "../api/revisions";
import i18n from "../i18n";
import {
  currentRevision,
  elementDetail,
  indexJob,
  kindList,
  repositoryResponse,
  revisionResponse,
} from "../test/fixtures";
import { jsonResponse, mockFetch } from "../test/http";
import { act, fireEvent, renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsUser } from "../test/session";
import { CART_USES, CARTS, count, packageOf, SHOP, table } from "../test/tables";
import RepositoryTables from "./RepositoryTables";

const tableKind = (plugin: string) => ({
  kind: `${plugin}.table`,
  plugin,
  label: "table",
  category: "VALUE" as const,
  external: false,
  table: true,
});
const KINDS = { ...kindList, elementKinds: [...kindList.elementKinds, tableKind("exposed"), tableKind("jakarta")] };
const NONE: Tables = { tables: [], packages: [], uses: [], relations: [], totalTables: 0, truncated: false };

function stubApi({
  tables = SHOP,
  uses = CART_USES,
  revision = {},
}: { tables?: Tables | Response; uses?: TableUses | Response; revision?: Partial<Revision> } = {}) {
  const answer = (body: unknown) => () => (body instanceof Response ? body.clone() : jsonResponse(200, body));
  const api = mockFetch([
    {
      match: "/api/v1/repositories/3",
      respond: () => jsonResponse(200, repositoryResponse({ currentRevision, latestJob: indexJob() })),
    },
    {
      match: /\/api\/v1\/revisions\/\d+$/,
      respond: () =>
        jsonResponse(200, revisionResponse({ components: [{ component: "plugin.exposed", version: "1.0" }], ...revision })),
    },
    { match: "/api/v1/kinds", respond: answer(KINDS) },
    { match: /\/revisions\/5\/tables(\?|$)/, respond: answer(tables) },
    { match: /\/table-uses/, respond: answer(uses) },
    {
      match: /\/api\/v1\/revisions\/5\/elements\/\d+$/,
      respond: () => jsonResponse(200, elementDetail({ id: CARTS, name: "carts", kind: "exposed.table", category: "VALUE" })),
    },
    {
      match: /\/elements\/\d+\/dependencies\?/,
      respond: () => jsonResponse(200, { items: [], page: 1, pageSize: 20, total: 0, leftOut: { external: 0 } }),
    },
  ]);
  vi.stubGlobal("fetch", api);
  return api;
}

const asked = (api: ReturnType<typeof stubApi>, what: RegExp) => api.mock.calls.map(([url]) => url).filter((url) => what.test(url));

function Address() {
  const how = useNavigationType();
  return (
    <output data-testid="address" data-how={how}>
      {useLocation().search}
    </output>
  );
}

function renderPage(search = "") {
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/repositories/:id/tables" element={<RepositoryTables />} />
      </Routes>
      <Address />
    </>,
    { route: `/repositories/3/tables${search}` },
  );
}

const address = () => screen.getByTestId("address").textContent ?? "";
const matrix = () => screen.findByRole("table", { name: /^Who uses which table/ });
const panel = () => screen.getByRole("complementary", { name: "The chosen table" });
const rowOf = (table_: HTMLElement, name: string | RegExp) => within(table_).getByRole("rowheader", { name }).closest("tr")!;
/** The name of a package at the head of its column. */
const columnOf = (grid: HTMLElement, name: string) => within(within(grid).getByRole("columnheader", { name })).getByRole("link");
const marks = (cell: Element) =>
  [...cell.querySelectorAll("svg [data-access]")].map((mark) => `${mark.getAttribute("data-access")}${mark.hasAttribute("data-hollow") ? " hollow" : ""}`);
const sentences = () => within(screen.getByRole("list", { name: "What stands out" })).getAllByRole("listitem").map((item) => item.textContent);

beforeEach(() => signInAsUser());
afterEach(async () => {
  vi.unstubAllGlobals();
  localStorage.clear();
  await i18n.changeLanguage("en");
});

describe("who uses the tables", () => {
  test("draws a row for each table under its package, and tells sure uses from candidates by shape", async () => {
    const api = stubApi();
    renderPage();
    const grid = await matrix();

    const columns = within(grid).getAllByRole("columnheader").map((head) => head.textContent);
    expect(columns).toEqual(["Table", "pay", "cart", "reports"]);
    const rows = within(grid).getAllByRole("rowheader").map((head) => head.textContent);
    // Each package heads its own tables.
    expect(rows).toEqual(["pay", "payments", "items · Links", "audit", "cart", "carts", "items · itemsTable"]);
    expect(within(grid).getAllByRole("rowgroup").slice(1)).toHaveLength(2);

    const [pay, cart, reports] = within(rowOf(grid, "carts")).getAllByRole("cell");
    expect(marks(pay)).toEqual([]);
    expect(marks(cart)).toEqual(["READS", "WRITES"]);
    expect(cart).toHaveAttribute("data-own");
    expect(cart).toHaveTextContent("2 declarations read, 1 declaration writes");
    expect(cart).toHaveAttribute("title", "carts\nshop.cart: 2 declarations read, 1 declaration writes");
    expect(reports).not.toHaveAttribute("data-own");
    expect(marks(within(rowOf(grid, /^items · itemsTable/)).getAllByRole("cell")[2])).toEqual(["READS hollow"]);
    expect(within(rowOf(grid, /^items · itemsTable/)).getAllByRole("cell")[2]).toHaveTextContent("candidate reads: 2");
    expect(marks(within(rowOf(grid, "payments")).getAllByRole("cell")[1])).toEqual(["WRITES hollow"]);

    // Every name is a link to its element.
    expect(within(grid).getByRole("link", { name: "carts" })).toHaveAttribute("href", "/repositories/3/element?revision=5&id=11");
    expect(asked(api, /\/tables/)).toEqual(["/api/v1/revisions/5/tables?test=false"]);
    await waitFor(() => expect(address()).toBe("?revision=5"));
  });

  test("says what stands out, with candidates apart", async () => {
    stubApi();
    renderPage();
    await matrix();

    expect(sentences()).toEqual([
      "1 of 5 tables is read outside the package that declares it. Only by candidates: 2 more. 1 is written outside it: items · itemsTable by pay. Only by candidates: 1 more.",
      "reports reads the most tables of others: 1. It declares none. Only by candidates: 2 more.",
      "carts is used by the most packages: 2.",
      "No use found outside test code for audit. Aleph may have missed it, for example when a shared base class reads the table.",
    ]);
    const list = screen.getByRole("list", { name: "What stands out" });
    await userEvent.click(within(list).getByRole("link", { name: "carts" }));
    expect(address()).toContain("table=11");
  });

  test("says so where nothing crosses a package, and names only a few", async () => {
    const tables = Array.from({ length: 12 }, (_, index) => table(index + 1, `t${index + 1}`, 1));
    stubApi({ tables: { ...NONE, tables, packages: [packageOf(1, "shop.cart")], totalTables: 40, truncated: true } });
    renderPage();
    await screen.findByRole("list", { name: "What stands out" });

    expect(sentences()).toEqual([
      "No table is certainly read outside the package that declares it. None is certainly written outside it.",
      expect.stringContaining("t9, t10 and 2 more."),
    ]);
    expect(screen.getByText("Only the 12 most connected of 40 tables are shown.")).toBeInTheDocument();
  });

  test("counts tests when asked, and remembers it", async () => {
    const api = stubApi();
    renderPage();
    await matrix();
    await userEvent.click(screen.getByRole("switch", { name: "Count tests too" }));

    await waitFor(() => expect(asked(api, /\/tables/)).toEqual(["/api/v1/revisions/5/tables?test=false", "/api/v1/revisions/5/tables"]));
    expect(localStorage.getItem("aleph.viewSettings.tables.tests")).toBe("true");
    await waitFor(() => expect(sentences().at(-1)).toMatch(/^No use found for audit\./));
  });

  test("lists only tables used outside their package, or those of one package, as steps of the history", async () => {
    stubApi();
    renderPage();
    const grid = await matrix();

    await userEvent.click(screen.getByRole("switch", { name: "Only tables used outside their package" }));
    expect(screen.getByTestId("address")).toHaveAttribute("data-how", "PUSH");
    expect(address()).toContain("outside=on");
    expect(within(grid).queryByRole("link", { name: "audit" })).not.toBeInTheDocument();

    const column = columnOf(grid, "cart");
    await userEvent.click(column);
    expect(address()).toContain("package=1");
    expect(column).toHaveAttribute("aria-current", "true");
    expect(within(await matrix()).getAllByRole("rowheader").map((head) => head.textContent)).toEqual([
      "pay",
      "payments",
      "cart",
      "carts",
      "items · itemsTable",
    ]);
    expect(screen.getByText(/^Only the tables that/)).toHaveTextContent("Only the tables that cart uses. Show all tables");

    await userEvent.click(columnOf(await matrix(), "cart"));
    expect(address()).not.toContain("package=");
    await userEvent.click(columnOf(await matrix(), "cart"));
    await userEvent.click(screen.getByRole("button", { name: "Show all tables" }));
    expect(address()).not.toContain("package=");
  });

  test("offers everything back where the filters leave no table", async () => {
    stubApi({ tables: { ...SHOP, uses: [count(CARTS, 1, { reading: 1 })] } });
    renderPage("?revision=5&outside=on");

    expect(await screen.findByText("These filters leave no table.", { exact: false })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show all tables" }));
    expect(await matrix()).toBeInTheDocument();
    expect(address()).toBe("?revision=5");
  });

  test("is one stop for the Tab key, and the arrow keys move between the names", async () => {
    stubApi();
    renderPage();
    const grid = await matrix();
    const names = within(grid).getAllByRole("link");
    const stops = () => names.filter((name) => name.tabIndex === 0);
    expect(stops()).toEqual([columnOf(grid, "pay")]);

    act(() => stops()[0].focus());
    await userEvent.keyboard("{ArrowRight}");
    expect(columnOf(grid, "cart")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(within(grid).getByRole("link", { name: "payments" })).toHaveFocus();
    expect(stops()).toEqual([document.activeElement]);
    await userEvent.keyboard("{Enter}");
    expect(address()).toContain("table=13");
    await userEvent.keyboard("{Control>}{ArrowDown}{/Control}");
    expect(within(grid).getByRole("link", { name: "payments" })).toHaveFocus();
    expect(screen.getByText("Chosen table: payments")).toHaveAttribute("role", "status");
  });

  test("pages the columns and sums those of the other pages", async () => {
    const packages = Array.from({ length: 30 }, (_, index) => packageOf(index + 1, `shop.p${String(index + 1).padStart(2, "0")}`));
    const uses = packages.map((one) => count(CARTS, one.id, { reading: 1 }));
    stubApi({ tables: { ...NONE, tables: [table(CARTS, "carts", 1)], packages, uses, totalTables: 1 } });
    renderPage();
    const grid = await matrix();

    expect(within(grid).getAllByRole("columnheader")).toHaveLength(1 + 24 + 1);
    expect(within(grid).getByRole("columnheader", { name: "in 6 other packages" })).toBeInTheDocument();
    const last = within(rowOf(grid, "carts")).getAllByRole("cell").at(-1)!;
    expect(last).toHaveTextContent("6 declarations read");
    const pager = screen.getByRole("navigation", { name: "Pages of packages" });
    expect(pager).toHaveTextContent("Packages 1–24 of 30");
    await userEvent.click(within(pager).getByRole("button", { name: "Next page" }));
    expect(pager).toHaveTextContent("Packages 25–30 of 30");
    expect(within(grid).getByRole("columnheader", { name: "in 24 other packages" })).toBeInTheDocument();
  });

  test("says the same as a table, closed until asked for", async () => {
    stubApi();
    renderPage();
    await matrix();
    await userEvent.click(screen.getByRole("button", { name: "The same as a table" }));
    const list = screen.getByRole("table", { name: "Tables and who uses them" });

    const cells = (name: string) => within(rowOf(list, name)).getAllByRole("cell").map((cell) => cell.textContent);
    // The join table refers to both it joins, so neither of them refers to the other.
    expect(cells("carts")).toEqual(["cart", "cart 2, reports 1", "cart 1", ""]);
    expect(cells("payments")).toEqual(["pay", "pay 1", "pay 2, cart +1 candidate", "carts (candidate)"]);
    expect(cells("items · Links")[3]).toBe("carts, payments");
    await userEvent.click(within(within(list).getByRole("rowheader", { name: "carts" })).getByRole("link"));
    expect(address()).toContain("table=11");
    await userEvent.click(screen.getByRole("button", { name: "The same as a table" }));
    expect(screen.queryByRole("table", { name: "Tables and who uses them" })).not.toBeInTheDocument();
  });
});

describe("the panel of a table", () => {
  test("opens on a click on the name, which is no step in the history, with files and declarations", async () => {
    const api = stubApi();
    renderPage();
    const grid = await matrix();
    expect(panel()).toHaveTextContent("No table chosen");

    await userEvent.click(within(grid).getByRole("link", { name: "carts" }));
    expect(screen.getByTestId("address")).toHaveAttribute("data-how", "REPLACE");
    expect(address()).toBe("?revision=5&table=11");
    expect(rowOf(grid, "carts")).toHaveAttribute("data-chosen");
    expect(within(grid).getByRole("link", { name: "carts" })).toHaveAttribute("aria-current", "true");

    const side = panel();
    expect(await within(side).findByRole("heading", { name: "Written in 1 file" })).toBeInTheDocument();
    expect(within(side).getByRole("heading", { name: "Read in 2 files, possibly in 1 more" })).toBeInTheDocument();
    expect(asked(api, /table-uses/)).toEqual(["/api/v1/revisions/5/elements/11/table-uses?test=false"]);
    expect(within(side).getByRole("link", { name: "cartsTable" })).toBeInTheDocument();
    expect(side).toHaveTextContent("src/cartsTable.kt:3");
    expect(side).toHaveTextContent("its own package");
    expect(side).toHaveTextContent("+1 candidate");

    const [written] = within(side).getAllByRole("button", { name: "Declarations in Store.kt" });
    expect(written).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(written);
    expect(within(side).getByRole("link", { name: "save" })).toBeInTheDocument();
    expect(side).toHaveTextContent("lines 10, 12");
    expect(side).toHaveTextContent("insert()");
    await userEvent.click(within(side).getByRole("button", { name: "Declarations in Guess.kt" }));
    // The badge of the declaration, beside that of the candidate relation further down.
    expect(within(side).getAllByRole("button", { name: /candidate/ })).toHaveLength(2);
    await userEvent.click(written);
    expect(within(side).queryByRole("link", { name: "save" })).not.toBeInTheDocument();
  });

  test("says which tables refer to it, a join table and a class with none included", async () => {
    stubApi();
    renderPage("?revision=5&table=11");
    const side = await screen.findByRole("complementary", { name: "The chosen table" });
    const referred = within(side).getByRole("heading", { name: "Referred to by" }).parentElement!;

    expect(within(referred).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "items · itemsTablecartId",
      expect.stringMatching(/^paymentscart.*candidate/),
      "items · LinkspaidWith",
      "no table of its ownowner",
    ]);
    expect(within(side).getByRole("heading", { name: "Refers to" }).parentElement).toHaveTextContent("no table");
  });

  test("says that no code uses it, that the list is cut, and that it could not be loaded", async () => {
    stubApi({ uses: { uses: [], packages: [], totalUses: 0, truncated: false } });
    const { unmount } = renderPage("?revision=5&table=15");
    expect(await screen.findByRole("heading", { name: "No code that Aleph sees writes it" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "No code that Aleph sees reads it" })).toBeInTheDocument();
    unmount();

    const [, , , guess] = CART_USES.uses;
    stubApi({ uses: { ...CART_USES, uses: [guess], totalUses: 7, truncated: true } });
    const again = renderPage("?revision=5&table=11");
    expect(await screen.findByRole("heading", { name: "Possibly read in 1 file" })).toBeInTheDocument();
    expect(screen.getByText("Only the first 1 of 7 uses are listed.")).toBeInTheDocument();
    again.unmount();

    stubApi({ uses: jsonResponse(500, {}) });
    renderPage("?revision=5&table=11");
    expect(await within(await screen.findByRole("complementary")).findByRole("alert")).toBeInTheDocument();
  });

  test("opens the element's panel from its names, whose link leads back to who uses a table", async () => {
    stubApi();
    renderPage("?revision=5&table=12");
    const side = await screen.findByRole("complementary", { name: "The chosen table" });
    await userEvent.click(within(side).getByRole("link", { name: "items" }));
    const drawer = await screen.findByRole("dialog");

    const link = await within(drawer).findByRole("link", { name: "Who uses this table" });
    expect(link).toHaveAttribute("href", "/repositories/3/tables?revision=5&table=11");
    // A new tab leaves the panel as it is.
    fireEvent.click(link, { ctrlKey: true });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await userEvent.click(link);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(address()).toBe("?revision=5&table=11");
  });
});

describe("how the tables relate", () => {
  test("draws lines, dashed for candidates, and lists the tables with none", async () => {
    stubApi();
    renderPage();
    await matrix();
    await userEvent.click(screen.getByRole("radio", { name: "How they relate" }));
    expect(screen.getByTestId("address")).toHaveAttribute("data-how", "PUSH");
    expect(address()).toContain("view=relations");
    expect(screen.queryByRole("switch", { name: "Only tables used outside their package" })).not.toBeInTheDocument();

    const picture = screen.getByRole("group", { name: /^Relations between tables/ });
    const line = (from: number, to: number) => picture.querySelector(`path[data-from="${from}"][data-to="${to}"]`)!;
    expect(line(13, 11)).toHaveAttribute("stroke-dasharray", "9 6");
    expect(line(12, 11)).not.toHaveAttribute("stroke-dasharray");
    expect(line(14, 11)).toBeInTheDocument();
    expect(line(14, 13)).toBeInTheDocument();
    expect(picture).toHaveTextContent("3 tables refer to it");
    expect(screen.getByRole("heading", { name: "Tables without a relation that Aleph reads: 1" })).toBeInTheDocument();
    expect(screen.getByText(/shared base class, are not drawn: 1\.$/)).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "What the marks mean" })).toHaveTextContent("certaincandidate");
  });

  test("keeps bright what the pointed or chosen table has a line to, and moves by arrows", async () => {
    stubApi();
    renderPage("?revision=5&view=relations");
    const picture = await screen.findByRole("group", { name: /^Relations between tables/ });
    const node = (id: number) => picture.querySelector(`[data-table="${id}"]`)!;
    expect(picture).not.toHaveAttribute("data-lit");

    fireEvent.mouseEnter(node(12));
    expect(node(12)).toHaveAttribute("data-on");
    expect(node(13)).toHaveAttribute("data-off");
    expect(node(11)).not.toHaveAttribute("data-off");
    fireEvent.mouseLeave(node(12));
    expect(picture).not.toHaveAttribute("data-lit");

    const names = within(picture).getAllByRole("link");
    expect(names.filter((name) => name.tabIndex === 0)).toHaveLength(1);
    const first = within(picture).getByRole("link", { name: "items · Links" });
    act(() => first.focus());
    expect(node(14)).toHaveAttribute("data-on");
    await userEvent.keyboard("{ArrowRight}");
    expect(within(picture).getByRole("link", { name: "payments" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(address()).toContain("table=13");
    await userEvent.keyboard("a{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}");
    expect(picture).toContainElement(document.activeElement as HTMLElement);
    act(() => (document.activeElement as HTMLElement).blur());
    // The chosen one stays bright when nothing is pointed at.
    expect(node(13)).toHaveAttribute("data-on");
  });

  test("draws no picture where no table refers to another", async () => {
    stubApi({ tables: { ...SHOP, relations: [] } });
    renderPage("?revision=5&view=relations");

    expect(await screen.findByRole("heading", { name: "Tables without a relation that Aleph reads: 5" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /^Relations between tables/ })).not.toBeInTheDocument();
  });
});

describe("when there is nothing to draw", () => {
  test("names the plugins that find tables where none is found", async () => {
    stubApi({ tables: NONE });
    renderPage();

    expect(
      await screen.findByText(
        "No table was found in the code. Tables are found by these plugins: exposed, jakarta. A table that only a migration makes is not read. Tables in test code are not counted.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("switch", { name: "Count tests too" }));
    expect(await screen.findByText(/migration makes is not read\.$/)).toBeInTheDocument();
  });

  test("says to index again where the index was made without those plugins, and asks nothing", async () => {
    const api = stubApi({ revision: { components: [{ component: "plugin.kotlin", version: "1.0" }] } });
    renderPage();

    expect(await screen.findByText(/made without the plugins that find tables/)).toBeInTheDocument();
    expect(asked(api, /\/tables/)).toEqual([]);
  });

  test("says that it could not be loaded", async () => {
    stubApi({ tables: jsonResponse(500, {}) });
    renderPage();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  test("drops the choices of another index and says so", async () => {
    stubApi();
    renderPage("?revision=4&table=11&package=1&outside=on");

    expect(await screen.findByText(/A newer index replaced/)).toBeInTheDocument();
    await waitFor(() => expect(address()).toBe("?revision=5&outside=on"));
    await userEvent.click(within(screen.getByRole("alert")).getByRole("button", { name: "Close" }));
    expect(screen.queryByText(/A newer index replaced/)).not.toBeInTheDocument();
  });

  test("says that the table in the address is not listed, and what else is missing", async () => {
    stubApi({ revision: { files: { indexed: 1, syntaxErrors: 0, skipped: 0, noLanguage: 0, withoutReferences: 2 } } });
    renderPage("?revision=5&table=99&package=99");

    expect(await screen.findByText(/^The table in the address is not listed here/)).toBeInTheDocument();
    expect(screen.getByText(/references were not read: 2\./)).toBeInTheDocument();
    expect(screen.queryByText(/^Only the tables that/)).not.toBeInTheDocument();
  });

  test("names no table as unused where there are too many uses and relations to give all", async () => {
    const uses = Array.from({ length: 50_000 }, (_, index) => count(CARTS, index % 2 ? 1 : 3, { reading: 1 }));
    const [first] = SHOP.relations;
    stubApi({ tables: { ...SHOP, uses, relations: Array.from({ length: 20_000 }, () => first) } });
    renderPage();

    expect(await screen.findByText(/too many uses to give them all.*too many relations/)).toBeInTheDocument();
    expect(sentences().join()).not.toMatch(/No use found/);
  });
});

test("speaks Polish", async () => {
  await i18n.changeLanguage("pl");
  stubApi();
  renderPage("?revision=5&table=11");

  expect(await screen.findByRole("table", { name: /^Kto używa której tabeli/ })).toBeInTheDocument();
  expect(await screen.findByRole("heading", { name: "Czytana w 2 plikach, być może też w 1 innym" })).toBeInTheDocument();
  const list = screen.getByRole("list", { name: "Co się wyróżnia" });
  expect(list).toHaveTextContent("1 z 5 tabel jest czytana poza pakietem, który ją deklaruje.");
  expect(list).toHaveTextContent("1 jest zapisywana poza nim: items · itemsTable przez pay.");
});
