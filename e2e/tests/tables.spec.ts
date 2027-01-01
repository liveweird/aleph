// The page of the tables: who reads and writes each, how they refer to each other, and the ways to it. It only reads the
// repository `tables` of ../fixtures/repos.sh, whose uses are counted by hand (../fixtures/tables.expected.mjs), and
// `hub`, which has no table.
import { hubRepository, tablesRepository } from "../contract/support.mjs";
import { dialog, expect, test } from "./helpers";
import type { Locator, Page } from "@playwright/test";

test.describe.configure({ mode: "default" });

let shop: { id: number };

test.beforeAll(async () => {
  test.setTimeout(90_000);
  shop = await tablesRepository();
});

const matrix = (page: Page) => page.getByRole("table", { name: /^Who uses which table\./ });
const columns = (page: Page) => matrix(page).getByRole("columnheader");
/** The name of a table, or of the package above its rows, at the head of a row. */
const heads = (page: Page) => matrix(page).getByRole("rowheader");
const row = (page: Page, table: string) =>
  matrix(page).getByRole("row").filter({ has: page.getByRole("rowheader", { name: table, exact: true }) });
/** The cells of a table's row, in the order of the columns. */
const cells = (page: Page, table: string) => row(page, table).getByRole("cell");
const panel = (page: Page) => page.getByRole("complementary", { name: "The chosen table" });
const chosen = (page: Page, table: string) => panel(page).getByRole("heading", { level: 3, name: table, exact: true });
const section = (page: Page, heading: string) => panel(page).getByRole("heading", { level: 4, name: heading, exact: true });
const address = (page: Page) => new URL(page.url()).searchParams;

async function openTables(page: Page): Promise<void> {
  await page.goto(`/repositories/${shop.id}/tables`);
  await expect(matrix(page)).toBeVisible();
}

const choose = (within: Locator, table: string) => within.getByRole("link", { name: table, exact: true }).click();

test("the tables of a repository show who reads and writes each, and what is only possible apart", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${shop.id}`);
  await page.getByRole("navigation", { name: "Repository pages" }).getByRole("link", { name: "Tables", exact: true }).click();

  await expect(columns(page)).toHaveText(["Table", "data", "billing", "report"]);
  await expect(heads(page)).toHaveText(["data", "users", "orders", "archive", "billing", "customers", "invoices"]);
  await expect(cells(page, "users")).toHaveText(["2 declarations read, 2 declarations write", "", "candidate reads: 1"]);
  await expect(cells(page, "orders")).toHaveText(["", "", "1 declaration reads"]);
  await expect(cells(page, "users").nth(2)).toHaveAttribute("title", "users\nshop.report: candidate reads: 1");

  // The drawing says the same: a mark that only candidates are behind is not filled.
  await expect(page.getByRole("list", { name: "What the marks mean" })).toContainText("hollow: candidates only");
  await expect(cells(page, "users").nth(2).locator("circle")).toHaveCSS("fill", "none");
  await expect(cells(page, "users").nth(0).locator("circle")).not.toHaveCSS("fill", "none");

  await expect(page.getByRole("list", { name: "What stands out" })).toContainText(
    "1 of 5 tables is read outside the package that declares it. Possibly 1 more.",
  );
});

test("a chosen table shows its files and declarations, and its address keeps it", async ({ adminPage: page }) => {
  await openTables(page);
  await expect(panel(page)).toContainText("No table chosen");
  await choose(heads(page), "users");

  await expect(chosen(page, "users")).toBeVisible();
  await expect(section(page, "Written in 1 file")).toBeVisible();
  await expect(section(page, "Read in 1 file, possibly in 1 more")).toBeVisible();
  await expect(panel(page).getByRole("link", { name: "buyer", exact: true })).toBeVisible();

  await panel(page).getByRole("button", { name: "Declarations in Report.kt" }).click();
  const possible = panel(page).getByRole("listitem").filter({ hasText: "COUNTED" });
  await expect(possible).toContainText("line 7");
  await expect(possible).toContainText("candidate");
  await expect(possible).toContainText("SQL()");
  // One file writes the table and reads it; the first of its two rows is the one that writes.
  await panel(page).getByRole("button", { name: "Declarations in UserStore.kt" }).first().click();
  await expect(panel(page).getByRole("listitem").filter({ hasText: "add" })).toContainText("line 10");
  await expect(panel(page).getByRole("listitem").filter({ hasText: "seed" })).toContainText("line 15");

  expect(address(page).get("table")).toMatch(/^\d+$/);
  await page.reload();
  await expect(chosen(page, "users")).toBeVisible();
  await expect(row(page, "users").getByRole("link", { name: "users", exact: true })).toHaveAttribute("aria-current", "true");
});

test("only the tables used outside their package are listed when asked", async ({ adminPage: page }) => {
  await openTables(page);
  await page.getByRole("switch", { name: "Only tables used outside their package" }).click();
  await expect(heads(page)).toHaveText(["data", "users", "orders"]);
  expect(address(page).get("outside")).toBe("on");

  await page.goBack();
  await expect(heads(page)).toHaveCount(7);
  await expect(page.getByRole("switch", { name: "Only tables used outside their package" })).not.toBeChecked();
});

test("what the tests do to a table is counted when asked, and the choice is kept", async ({ adminPage: page }) => {
  await openTables(page);
  await choose(heads(page), "users");
  await expect(section(page, "Written in 1 file")).toBeVisible();

  await page.getByRole("switch", { name: "Count tests too" }).click();
  await expect(cells(page, "users").first()).toHaveText("2 declarations read, 3 declarations write");
  await expect(section(page, "Written in 2 files")).toBeVisible();
  await expect(panel(page).getByRole("button", { name: "Declarations in UserStoreTest.kt" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("switch", { name: "Count tests too" })).toBeChecked();
  await expect(cells(page, "users").first()).toHaveText("2 declarations read, 3 declarations write");
});

test("a package at the head of a column leaves the tables it uses, until it is released", async ({ adminPage: page }) => {
  await openTables(page);
  const head = columns(page).getByRole("link", { name: "report", exact: true });
  await head.click();
  await expect(page.getByText("Only the tables that report uses.")).toBeVisible();
  await expect(heads(page)).toHaveText(["data", "users", "orders"]);
  await expect(head).toHaveAttribute("aria-current", "true");
  expect(address(page).get("package")).toMatch(/^\d+$/);

  await head.click();
  await expect(heads(page)).toHaveCount(7);
  await expect(page.getByText("Only the tables that report uses.")).toHaveCount(0);
  expect(address(page).get("package")).toBeNull();
});

test("the other picture shows which table refers to which, and a table with no relation", async ({ adminPage: page }) => {
  await openTables(page);
  await page.getByRole("radiogroup", { name: "Picture" }).getByText("How they relate", { exact: true }).click();

  const picture = page.getByRole("group", { name: /^Relations between tables\./ });
  await expect(picture.getByRole("link", { name: "orders", exact: true })).toBeVisible();
  await expect(picture.getByRole("link", { name: "invoices", exact: true })).toBeVisible();
  await expect(picture.getByText("1 table refers to it")).toHaveCount(2);
  await expect(picture.locator("path")).toHaveCount(2);
  await expect(picture.getByRole("link", { name: "archive", exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Tables without a relation that Aleph reads: 1" })).toBeVisible();

  await choose(picture, "orders");
  await expect(chosen(page, "orders")).toBeVisible();
  // Pressed where it stands, so that no line or box lies over a name.
  await choose(picture, "customers");
  await expect(chosen(page, "customers")).toBeVisible();
  const drawn = page.getByRole("region", { name: "How the tables refer to each other" });
  await drawn.getByRole("listitem").getByRole("link", { name: "archive", exact: true }).click();
  await expect(chosen(page, "archive")).toBeVisible();
  await expect(section(page, "No code outside tests that Aleph sees reads it")).toBeVisible();
  expect(address(page).get("view")).toBe("relations");
});

test("a table's own page leads back to who uses it", async ({ adminPage: page }) => {
  await openTables(page);
  await choose(heads(page), "users");
  await choose(panel(page), "users");
  const element = await dialog(page, "users");
  await element.getByRole("link", { name: "Open page", exact: true }).click();
  await expect(element).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`/repositories/${shop.id}/element#`));
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("users");

  await page.getByRole("link", { name: "Who uses this table", exact: true }).click();
  await expect(chosen(page, "users")).toBeVisible();
  await expect(row(page, "users")).toBeVisible();
});

test("a repository without tables says why there are none", async ({ adminPage: page }) => {
  const hub = await hubRepository();
  await page.goto(`/repositories/${hub.id}`);
  await page.getByRole("navigation", { name: "Repository pages" }).getByRole("link", { name: "Tables", exact: true }).click();

  await expect(page.getByText(/^No table was found in the code\./)).toContainText(/Tables are found by these plugins: .*exposed/);
  await expect(page.getByText(/^No table was found in the code\./)).toContainText("A table that only a migration makes is not read.");
  await expect(page.getByRole("radiogroup", { name: "Picture" })).toHaveCount(0);
  await expect(page.getByRole("switch", { name: "Count tests too" })).toBeVisible();
});

test("each picture is one stop for the Tab key, and the arrows move between its names", async ({ adminPage: page }) => {
  await openTables(page);
  const region = page.getByRole("region", { name: "Tables and packages" });
  const name = (named: string) => region.getByRole("link", { name: named, exact: true });

  // The last name in the sentences is the stop before the picture: the next one is the first name of the matrix.
  const before = page.getByRole("list", { name: "What stands out" }).getByRole("link").last();
  await before.focus();
  await page.keyboard.press("Tab");
  await expect(columns(page).getByRole("link", { name: "data", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(columns(page).getByRole("link", { name: "billing", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(name("users")).toBeFocused();

  // One more Tab leaves the whole picture, and the way back is to the name left.
  await page.keyboard.press("Tab");
  await expect(region.locator(":focus")).toHaveCount(0);
  await page.keyboard.press("Shift+Tab");
  await expect(name("users")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(chosen(page, "users")).toBeVisible();

  await page.getByRole("radiogroup", { name: "Picture" }).getByText("How they relate", { exact: true }).click();
  const picture = page.getByRole("group", { name: /^Relations between tables\./ });
  await expect(picture).toBeVisible();
  await before.focus();
  await page.keyboard.press("Tab");
  await expect(picture.locator(":focus")).toHaveCount(1);
  const first = await picture.locator(":focus").textContent();
  await page.keyboard.press("ArrowDown");
  await expect(picture.locator(":focus")).toHaveCount(1);
  await expect(picture.locator(":focus")).not.toHaveText(first ?? "");
  await page.keyboard.press("Tab");
  await expect(picture.locator(":focus")).toHaveCount(0);
});
