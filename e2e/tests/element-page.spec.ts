// The page of one element: how it is reached, what its address holds and what it says of an element that is not there.
// It only reads the repositories `shared` and `maven` of ../fixtures/repos.sh.
import type { Locator, Page } from "@playwright/test";
import { mavenRepository, sharedRepository } from "../contract/support.mjs";
import { dialog, expect, expectScheme, scan, test } from "./helpers";

test.describe.configure({ mode: "default" });

let shared: { id: number; currentRevision: { commit: { id: string } }; sourceControl: { url: string } };

test.beforeAll(async () => {
  test.setTimeout(90_000);
  shared = await sharedRepository();
});

const CORE = "core/src/main/kotlin/shop/core";
const BOOK = `${CORE}/Book.kt`;

/** An address as `Copy link` gives it: the keys of `plugins.md`, "Stable keys", in the fragment. */
const lasting = (parts: Record<string, string>) => `/repositories/${shared.id}/element#${new URLSearchParams(parts)}`;
const bookClass = () => lasting({ key: "type:Book", in: `file:${BOOK}`, name: "shop.core.Book" });

const title = (page: Page) => page.getByRole("heading", { level: 2 });
const around = (page: Page) => page.getByRole("navigation", { name: "Declared inside" });
const contains = (page: Page) => page.getByRole("list", { name: "Contains", exact: true });
const path = (page: Page) => new URL(page.url()).pathname + new URL(page.url()).hash;

/** The link to a place, read and never followed: the host is not asked for anything. */
const source = (page: Page, place: string) =>
  page.getByRole("link", { name: `Open ${place} in ${shared.sourceControl.url.replace(/^https:\/\//, "")}`, exact: true });
const blob = (file: string) => `${shared.sourceControl.url}/blob/${shared.currentRevision.commit.id}/${file}`;

test("from the panel of an element to its own page, and on to what is around it", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${shared.id}/elements`);
  await page.getByRole("button", { name: /^Filters/ }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Book");
  await page.getByRole("table", { name: "Elements" }).getByRole("link", { name: "Book", exact: true }).click();
  const panel = await dialog(page, "Book");
  await panel.getByRole("link", { name: "Open page", exact: true }).click();
  await expect(panel).toBeHidden();

  await expect(title(page)).toHaveText("Book");
  await expect(title(page)).toBeFocused();
  await expect(page).toHaveTitle("Book · Aleph");
  await expect.poll(() => path(page)).toBe(bookClass());
  // Beside the name, and where the element is said to be written.
  await expect(source(page, `${BOOK}:3-5`)).toHaveCount(2);
  await expect(source(page, `${BOOK}:3-5`).first()).toHaveAttribute("href", `${blob(BOOK)}#L3-L5`);
  await expect(contains(page).getByRole("link", { name: "price", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Measures", exact: true })).toBeVisible();

  // The address that replaced the link's own finds it again, and is the only step it added to the history.
  await page.reload();
  await expect(title(page)).toHaveText("Book");
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/repositories/${shared.id}/elements$`));
  await page.goForward();

  // Where the class is written leads to the file's page too, beside the icon that leads to the lines.
  await page.getByRole("link", { name: `${BOOK}:3-5`, exact: true }).click();
  await expect(title(page)).toHaveText("Book.kt");
  await page.goBack();
  await expect(title(page)).toHaveText("Book");

  await around(page).getByRole("link", { name: "Book.kt", exact: true }).click();
  await expect(title(page)).toHaveText("Book.kt");
  await expect(title(page)).toBeFocused();
  await expect.poll(() => path(page)).toBe(lasting({ key: `file:${BOOK}`, name: BOOK }));
  await contains(page).getByRole("link", { name: "Book", exact: true }).click();
  await expect(title(page)).toHaveText("Book");
  await page.goBack();
  await expect(title(page)).toHaveText("Book.kt");
});

test("a package leads to its files and their source", async ({ adminPage: page }) => {
  await page.goto(bookClass());
  await around(page).getByRole("link", { name: "shop.core", exact: true }).click();
  await expect(title(page)).toHaveText("shop.core");
  // A package is written in no file, so only its files have a way to the source.
  await expect(contains(page).getByRole("link", { name: "Book.kt", exact: true })).toBeVisible();
  await expect(source(page, BOOK)).toHaveAttribute("href", blob(BOOK));
  await contains(page).getByRole("link", { name: "Book.kt", exact: true }).click();
  await expect(title(page)).toHaveText("Book.kt");
  await expect(source(page, `${BOOK}:1-5`).first()).toBeVisible();
});

test("a copied address brings the page again, and an element that is gone is told", async ({ adminPage: page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(bookClass());
  await page.getByRole("button", { name: "Copy link", exact: true }).click();
  await expect(page.getByText("Link copied", { exact: true })).toBeVisible();
  const copied = new URL(await page.evaluate(() => navigator.clipboard.readText()));
  expect(copied.pathname + copied.hash).toBe(bookClass());

  // As after a change to the code: the file is there, and no element has the key.
  await page.goto(lasting({ key: "type:Magazine", in: `file:${BOOK}`, name: "shop.core.Magazine" }));
  await expect(title(page)).toHaveText("shop.core.Magazine");
  await expect(page.getByRole("alert", { name: "Not in the current index" })).toContainText("removed, renamed or moved, or its parameters changed");
  await page.getByRole("link", { name: "Open the page of its file, Book.kt", exact: true }).click();
  await expect(title(page)).toHaveText("Book.kt");
  await page.goBack();
  await page.getByRole("link", { name: "Search the element list for “Magazine”", exact: true }).click();
  await expect(page.getByText("Only names with “Magazine” are listed.", { exact: true })).toBeVisible();
  await expect(page.getByText("No element matches these filters.", { exact: true })).toBeVisible();
});

/** Enter on the first link of every page, which a keyboard reaches before anything else. */
async function skipToContent(page: Page) {
  await page.getByRole("link", { name: "Skip to main content", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
}

/** Tab until the focus is there, as a person would. */
async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let presses = 0; presses < 40; presses++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((element) => element === document.activeElement)) return;
  }
  await expect(target, "reached by Tab").toBeFocused();
}

/** What is counted of the element under one of the terms of its page. */
const counted = (page: Page, term: string) =>
  page.getByRole("term").filter({ hasText: new RegExp(`^${term}$`) }).first().locator("+ dd");

/** A link in one of the lists of the page. */
const listed = (page: Page, list: string, name: string) =>
  page.getByRole("list", { name: list, exact: true }).getByRole("link", { name, exact: true });

test("a Java class says what it uses and what uses it", async ({ adminPage: page }) => {
  test.setTimeout(90_000);
  const maven = await mavenRepository();
  const stock = { key: "type:Stock", in: "file:core/src/main/java/depot/core/Stock.java", name: "depot.core.Stock" };
  await page.goto(`/repositories/${maven.id}/element#${new URLSearchParams(stock)}`);
  await expect(title(page)).toHaveText("Stock");
  await expect(contains(page).getByRole("link", { name: "count", exact: true })).toBeVisible();
  for (const term of ["Depends on", "Used by"]) await expect(counted(page, term)).toHaveText(/^[1-9]/);
  await expect(page.getByText(/Its dependencies are missing/)).toHaveCount(0);

  await expect(listed(page, "Depends on", "Item")).toBeVisible();
  await page.getByRole("tab", { name: "Used by" }).click();
  // Java beside it, Java of another module and a Kotlin function.
  for (const name of ["Crate", "Desk", "held"]) await expect(listed(page, "Used by", name)).toBeVisible();
});

test("a file that was not read says what is not known of it", async ({ adminPage: page }) => {
  // Over the size a file may have, so that nothing of it was read.
  const file = `${CORE}/Catalogue.kt`;
  await page.goto(lasting({ key: `file:${file}`, name: file }));
  await expect(title(page)).toHaveText("Catalogue.kt");
  await expect(page.getByText(/Its dependencies are missing/)).toBeVisible();
  for (const term of ["Depends on", "Used by"]) await expect(counted(page, term)).toHaveText("not read");
  await page.getByRole("tab", { name: "Used by" }).click();
  await expect(page.getByText(/^Not known: nothing was found to use it/)).toBeVisible();
});

test("skipping to the content keeps the address, and the page is worked by keyboard", async ({ adminPage: page }) => {
  await page.goto(bookClass());
  await expect(title(page)).toBeFocused();
  await skipToContent(page);
  expect(path(page)).toBe(bookClass());
  await expect(title(page)).toHaveText("Book");

  await tabTo(page, contains(page).getByRole("link", { name: "price", exact: true }));
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("price");
  await expect(title(page)).toBeFocused();

  // A query stands in the fragment too.
  const query = "MATCH (t:type) RETURN t";
  await page.goto(`/repositories/${shared.id}/elements#query=${encodeURIComponent(query)}`);
  const editor = page.getByRole("textbox", { name: "Query", exact: true });
  await expect(editor).toHaveText(query);
  await skipToContent(page);
  expect(path(page)).toBe(`/repositories/${shared.id}/elements#query=${encodeURIComponent(query)}`);
  await expect(editor).toHaveText(query);
});

for (const scheme of ["light", "dark"] as const) {
  test(`the page of an element passes axe and fits a narrow screen in the ${scheme} scheme`, async ({
    newDevice,
    adminState,
  }) => {
    test.slow(); // three scans, each at two widths
    const page = await newDevice({ colorScheme: scheme, storageState: adminState });
    const pages = [
      ["a type", bookClass()],
      ["a file", lasting({ key: `file:${BOOK}` })],
      ["a gone element", lasting({ key: "type:Magazine", in: `file:${BOOK}`, name: "shop.core.Magazine" })],
    ] as const;
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 844 });
      for (const [what, address] of pages) {
        await page.goto(address);
        await expectScheme(page, scheme);
        await expect(title(page)).toBeVisible();
        await expect(page.getByRole("status", { name: "Loading…" })).toHaveCount(0);
        await scan(page, `${what}, ${width} px wide`);
        const scrolled = await page.evaluate(() => document.documentElement.scrollWidth);
        expect.soft(scrolled, `${what} at ${width} px does not scroll sideways`).toBeLessThanOrEqual(width);
      }
    }
  });
}
