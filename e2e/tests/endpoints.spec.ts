// The page of the endpoints: what each can lead to by path and by table, the way to a table, and the ways to the page. It
// only reads the repository `endpoints` of ../fixtures/repos.sh, whose answer is counted by hand
// (../fixtures/endpoints.expected.mjs), and `hub`, which has no endpoint.
import { endpointsRepository, hubRepository } from "../contract/support.mjs";
import { dialog, expect, test } from "./helpers";
import type { Locator, Page } from "@playwright/test";

test.describe.configure({ mode: "default" });

let shop: { id: number };

test.beforeAll(async () => {
  test.setTimeout(90_000);
  shop = await endpointsRepository();
});

const MISSED = "Aleph may have missed a way, for example when a table is passed to a shared helper.";
const USERS_CELL = "GET /users, 2 endpoints here: can write 1 table; can read 1 table";
const LATEST_CELL = "GET /orders/latest: can possibly read 2 tables";
const PATHS = ["/health", "/invoices", "/orders/latest", "/users", "/… (a part Aleph could not read)"];

const tree = (page: Page) => page.getByRole("treegrid", { name: /^Endpoints by path and method\./ });
const rows = (page: Page) => tree(page).getByRole("rowheader");
const cell = (page: Page, name: string) => tree(page).getByRole("button", { name, exact: true });
const sentences = (page: Page) => page.getByRole("list", { name: "What stands out" }).getByRole("listitem");
const panel = (page: Page) => page.getByRole("complementary", { name: "The chosen endpoint" });
const chosen = (page: Page, name: string) => panel(page).getByRole("heading", { level: 3, name, exact: true });
const way = (page: Page, name: string) => panel(page).getByRole("list", { name: `The way from ${name}`, exact: true });
const matrix = (page: Page) => page.getByRole("table", { name: /^Which endpoints lead to each table\./ });
const tablePanel = (page: Page) => page.getByRole("complementary", { name: "The chosen table" });
const tableSection = (page: Page, heading: string) => tablePanel(page).getByRole("heading", { level: 4, name: heading, exact: true });
const address = (page: Page) => new URL(page.url()).searchParams;

async function openEndpoints(page: Page): Promise<void> {
  await page.goto(`/repositories/${shop.id}/endpoints`);
  await expect(tree(page)).toBeVisible();
}

const choose = (within: Locator, table: string) => within.getByRole("link", { name: table, exact: true }).click();

/** The line from a step of a way to the step before it, as the style sheet draws it: only a browser can say. */
const elbow = (step: Locator) =>
  step.evaluate((item) => {
    const drawn = getComputedStyle(item, "::before");
    return {
      lines: [drawn.borderBottomStyle, drawn.borderLeftStyle],
      widths: [drawn.borderTopWidth, drawn.borderRightWidth, drawn.borderBottomWidth, drawn.borderLeftWidth],
      colour: drawn.borderBottomColor,
    };
  });

test("the endpoints of a repository are listed by path with what each can lead to, and what stands out", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${shop.id}`);
  await page.getByRole("navigation", { name: "Repository pages" }).getByRole("link", { name: "Endpoints", exact: true }).click();

  await expect(rows(page)).toHaveText(PATHS);
  await expect(tree(page).getByRole("columnheader")).toHaveText(["7 endpoints", "GET", "POST"]);
  await expect(cell(page, USERS_CELL)).toBeVisible();
  await expect(cell(page, "POST /users: can write 1 table")).toBeVisible();
  await expect(cell(page, LATEST_CELL)).toBeVisible();
  await expect(cell(page, "GET /health: Aleph found no table")).toBeVisible();

  await expect(sentences(page)).toHaveText([
    "Endpoints that can lead to a table: 5 of 7. For the others Aleph found no table.",
    "GET endpoints that can write a table: 1 of 6, for example GET /users. Show only these",
    /^(GET|POST) \/users and others \(1\) can write the most tables that Aleph found, each 1\.$/,
    `No endpoint outside test code is seen to lead to carts. ${MISSED}`,
    "Methods and paths declared more than once in one module: 1, for example GET /users.",
  ]);
});

test("an endpoint chosen with the keys shows the way to its tables, what is only possible drawn and told as such", async ({
  adminPage: page,
}) => {
  await openEndpoints(page);
  await expect(panel(page)).toContainText("No endpoint chosen");

  // The last link of the sentences is the stop before the tree: the next one is the first mark.
  await sentences(page).getByRole("link").last().focus();
  await page.keyboard.press("Tab");
  await expect(cell(page, "GET /health: Aleph found no table")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(cell(page, LATEST_CELL)).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(cell(page, LATEST_CELL)).toHaveAttribute("aria-pressed", "true");
  await expect(chosen(page, "GET /orders/latest")).toBeVisible();
  await expect(panel(page)).toContainText("From the start, only what is written on its lines 33–35 is followed.");
  await expect(panel(page)).toContainText("Can possibly read 2 tables.");

  // From the handler through the method of the interface to the two that may take its place.
  const steps = way(page, "GET /orders/latest");
  await expect(steps.getByRole("listitem")).toHaveCount(4);
  const called = steps.locator(":scope > li > ul > li");
  const below = called.locator(":scope > ul > li");
  await expect(below).toHaveCount(2);
  await expect(below.filter({ hasText: "StoredOrders" })).toContainText("in a subtype");
  await expect(below.filter({ hasText: "StoredOrders" }).getByRole("link", { name: "orders", exact: true })).toBeVisible();
  await expect(below.filter({ hasText: "ArchivedOrders" }).getByRole("link", { name: "archive", exact: true })).toBeVisible();
  await expect(below.filter({ hasText: "possible" })).toHaveCount(2);

  // The line to a possible step is the thin line of a sure one, only dashed.
  const sure = await elbow(called);
  const possible = await elbow(below.first());
  expect(sure.lines).toEqual(["solid", "solid"]);
  expect(possible.lines).toEqual(["dashed", "dashed"]);
  expect(possible.widths).toEqual(["0px", "0px", "1px", "1px"]);
  expect(possible.widths).toEqual(sure.widths);
  expect(possible.colour).toBe(sure.colour);

  expect(address(page).get("endpoint")).toMatch(/^\d+$/);
  await page.reload();
  await expect(chosen(page, "GET /orders/latest")).toBeVisible();
});

test("a table's name leads to the endpoints of the table, and Back returns", async ({ adminPage: page }) => {
  await openEndpoints(page);
  await cell(page, USERS_CELL).click();
  // Written twice: both are told, each with its way.
  await expect(chosen(page, "GET /users")).toHaveCount(2);
  // The handler is called `users` too, so the table's name is taken from its chip on the way.
  const chip = way(page, "GET /users").first().locator("span").filter({ hasText: /^can read users$/ });
  await chip.getByRole("link", { name: "users", exact: true }).click();

  await expect(matrix(page)).toBeVisible();
  // The name that was pressed went with the other picture: the focus is on the heading of this one.
  await expect(page.getByRole("heading", { level: 3, name: "Which endpoints lead to each table", exact: true })).toBeFocused();
  expect(address(page).get("view")).toBe("tables");
  await expect(matrix(page).getByRole("columnheader")).toHaveText([
    "Table",
    "/users",
    "/…",
    "/health",
    "/invoices",
    "/orders",
    "endpoints in all",
  ]);
  await expect(matrix(page).getByRole("rowheader")).toHaveText(["users", "archive", "invoices", "orders", "visits", "carts"]);
  await expect(tablePanel(page).getByRole("heading", { level: 3, name: "users", exact: true })).toBeVisible();
  await expect(tableSection(page, "Can be written by 1 endpoint")).toBeVisible();
  await expect(tableSection(page, "Can be read by 2 endpoints")).toBeVisible();
  await expect(tablePanel(page).getByRole("listitem")).toHaveText([
    "POST /users1 step away",
    "GET /users1 step away",
    "GET /users1 step away",
  ]);

  await choose(matrix(page), "carts");
  await expect(tableSection(page, "Aleph found no endpoint outside test code that can write it.")).toBeVisible();
  await expect(tablePanel(page)).toContainText(MISSED);

  await matrix(page).getByRole("button", { name: "/orders", exact: true }).click();
  await expect(rows(page)).toHaveText(["/orders/latest"]);
  await expect(page.getByRole("textbox", { name: "Part of a path" })).toHaveValue("/orders");
  await expect(page.getByRole("heading", { level: 3, name: "What each endpoint leads to", exact: true })).toBeFocused();

  await page.goBack();
  await expect(tablePanel(page).getByRole("heading", { level: 3, name: "carts", exact: true })).toBeVisible();
  await page.goBack();
  await expect(rows(page)).toHaveText(PATHS);
  await expect(chosen(page, "GET /users")).toHaveCount(2);
});

test("only the GET endpoints that can write are left when asked, until Back", async ({ adminPage: page }) => {
  await openEndpoints(page);
  const writes = page.getByRole("switch", { name: "Only GET that can write" });
  await writes.click();

  await expect(rows(page)).toHaveText(["/users"]);
  await expect(cell(page, "GET /users: can write 1 table; can read 1 table")).toBeVisible();
  await expect(sentences(page).getByRole("button", { name: "Stop showing only these" })).toBeVisible();
  expect(address(page).get("write")).toBe("on");

  await page.goBack();
  await expect(rows(page)).toHaveText(PATHS);
  await expect(writes).not.toBeChecked();
});

test("an endpoint's page, a table's panel and the command palette lead to the endpoints", async ({ adminPage: page }) => {
  await openEndpoints(page);
  await cell(page, "GET /invoices: can read 1 table").click();
  await chosen(page, "GET /invoices").getByRole("link").click();
  const element = await dialog(page, "GET /invoices");
  await element.getByRole("link", { name: "Open page", exact: true }).click();
  await expect(element).toBeHidden();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("GET /invoices");

  await page.getByRole("link", { name: "What this endpoint leads to", exact: true }).click();
  await expect(chosen(page, "GET /invoices")).toBeVisible();
  await expect(cell(page, "GET /invoices: can read 1 table")).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("navigation", { name: "Repository pages" }).getByRole("link", { name: "Tables", exact: true }).click();
  const uses = page.getByRole("table", { name: /^Who uses which table\./ });
  await uses.getByRole("rowheader", { name: "orders", exact: true }).getByRole("link").click();
  await tablePanel(page).getByRole("link", { name: "Which endpoints lead to it", exact: true }).click();
  await expect(matrix(page)).toBeVisible();
  await expect(tableSection(page, "Can possibly be read by 1 endpoint")).toBeVisible();
  await expect(tablePanel(page).getByRole("listitem")).toHaveText(["GET /orders/latest2 steps away, possible"]);

  await page.goto(`/repositories/${shop.id}`);
  await expect(page.getByRole("navigation", { name: "Repository pages" })).toBeVisible();
  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog");
  await page.getByPlaceholder("Jump to a page…").fill("Endpoints");
  await palette.getByRole("button", { name: "Endpoints", exact: true }).click();
  await expect(rows(page)).toHaveText(PATHS);
});

test("a repository without endpoints says why there are none", async ({ adminPage: page }) => {
  const hub = await hubRepository();
  await page.goto(`/repositories/${hub.id}`);
  await page.getByRole("navigation", { name: "Repository pages" }).getByRole("link", { name: "Endpoints", exact: true }).click();

  const why = page.getByText(/^No endpoint was found in the code\./);
  await expect(why).toContainText(/Endpoints are found by these plugins: .*ktor/);
  await expect(why).toContainText("Routes of other frameworks are not read.");
  await expect(page.getByRole("radiogroup", { name: "Picture" })).toHaveCount(0);
  await expect(page.getByRole("switch", { name: "Count tests too" })).toBeVisible();
});
