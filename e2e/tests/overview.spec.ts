// What an indexed repository says about its code. `journey`, a copy of the small code base whose
// answer is counted by hand (../fixtures/shared), and `large`, big enough that a job of it can be
// watched and cancelled, are this spec's own.
import type { Page } from "@playwright/test";
import { admin, call } from "../contract/support.mjs";
import { dialog, expect, expectScheme, freshRepository, scan, test } from "./helpers";

test.describe.configure({ mode: "default" });

let journey: { id: number };

test.beforeAll(async () => {
  test.setTimeout(90_000);
  journey = await freshRepository("journey");
});

/** The value of one named fact, as the pages list them. */
const fact = (page: Page, label: string) =>
  page
    .locator("dl > div")
    .filter({ has: page.getByRole("term").filter({ hasText: new RegExp(`^${label}$`) }) })
    .getByRole("definition")
    .first();

const row = (page: Page, table: string, name: string) =>
  page.getByRole("table", { name: table, exact: true }).getByRole("row", { name, exact: true });

const pages = (page: Page) => page.getByRole("navigation", { name: "Repository pages" });

test("the overview counts what was read and what was not", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${journey.id}`);
  await expect(fact(page, "Files indexed")).toHaveText("16");
  await expect(fact(page, "Files with syntax errors")).toHaveText("1");
  await expect(fact(page, "Files skipped")).toHaveText("3");
  await expect(fact(page, "Files no language reads")).toHaveText("3");
  await expect(fact(page, "Lines read")).toHaveText("147");
  await expect(fact(page, "Message")).toHaveText("A shop");

  for (const reason of ["A submodule, which is not read", "A link, which is not followed", "Too large to parse"]) {
    await expect(row(page, "Skipped files by reason", `${reason} 1`)).toBeVisible();
  }
  for (const counted of ["Module 6", "Type 10", "Callable 26", "Value 6"]) {
    await expect(row(page, "Elements", counted)).toBeVisible();
  }
  // Exact, container only, candidate.
  for (const counted of ["Import 10 0 0", "Inheritance 1 0 0", "Realization 3 0 0", "Extension 1 0 0", "Access 10 0 0"]) {
    await expect(row(page, "Dependencies", counted)).toBeVisible();
  }
  const job = page.getByRole("table", { name: "Index jobs" }).getByRole("row").nth(1);
  await expect(job).toContainText("Succeeded");
  await expect(job).toContainText("17 of 17");
});

test("from an element to what it depends on, and on to the next", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${journey.id}/elements`);
  await page.getByRole("button", { name: /^Filters/ }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Order");
  await page.getByRole("table", { name: "Elements" }).getByRole("link", { name: "Order", exact: true }).click();

  const order = await dialog(page, "Order");
  await expect(fact(page, "Written in")).toHaveText("core/src/main/kotlin/shop/core/Order.kt:3-5");
  const used = order.getByRole("list", { name: "Depends on" }).getByRole("listitem");
  const item = used.filter({ hasText: "shop.core.Item" });
  await expect(item).toContainText("calls × 1");
  await expect(item).toContainText("property type × 1");
  await expect(used.filter({ hasText: "shop.core.Customer" })).toContainText("property type × 1");

  await item.getByRole("link", { name: "Item", exact: true }).click();
  const next = await dialog(page, "Item");
  await expect(fact(page, "Written in")).toHaveText("core/src/main/kotlin/shop/core/Item.kt:3-5");
  await next.getByRole("tab", { name: "Used by" }).click();
  const users = next.getByRole("list", { name: "Used by" }).getByRole("listitem");
  await expect(users.filter({ hasText: "shop.core.Book" })).toContainText("extends × 1");
  await expect(users.filter({ hasText: "shop.core.Order" })).toContainText("calls × 1");

  await page.keyboard.press("Escape");
  await expect(next).toBeHidden();
});

test("libraries are left out of what an element depends on until they are asked for", async ({
  adminPage: page,
  newDevice,
  adminState,
}) => {
  await page.goto(`/repositories/${journey.id}/elements`);
  await page.getByRole("button", { name: /^Filters/ }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Order");
  await page.getByRole("table", { name: "Elements" }).getByRole("link", { name: "Order", exact: true }).click();

  const order = await dialog(page, "Order");
  const used = order.getByRole("list", { name: "Depends on" }).getByRole("listitem");
  const libraries = order.getByRole("switch", { name: "Libraries" });
  await expect(used.filter({ hasText: "shop.core.Item" })).toBeVisible();
  await expect(used.filter({ hasText: "kotlin.Int" })).toHaveCount(0);
  await expect(libraries).not.toBeChecked();
  await expect(libraries).toHaveAccessibleDescription("Left out of this list: 1");

  await libraries.click();
  await expect(libraries).toBeChecked();
  await expect(used.filter({ hasText: "kotlin.Int" })).toContainText("external type");
  await expect(page).toHaveURL(/\/elements\?external=on$/);

  await page.keyboard.press("Escape");
  await expect(order).toBeHidden();
  await page.getByRole("navigation", { name: "Repository pages" }).getByRole("link", { name: "Graph" }).click();
  const leftOut = page.getByRole("region", { name: "What this picture leaves out" });
  await expect(leftOut).toContainText("Test code is left out.");
  await expect(leftOut).not.toContainText("Libraries");
  await expect(page.getByRole("button", { name: /^kotlin external package\b/ })).toBeVisible();
  await expect(page).toHaveURL(/[?&]external=on\b/);

  // The page of the element has an address to send.
  await page.goto(`/repositories/${journey.id}/elements`);
  await page.getByRole("table", { name: "Elements" }).getByRole("link", { name: "Order", exact: true }).click();
  await (await dialog(page, "Order")).getByRole("link", { name: "Open page", exact: true }).click();
  await expect(page).toHaveURL(/\/element\?external=on#key=/);
  const shared = page.url();
  await page.reload();
  await expect(page.getByRole("list", { name: "Depends on" })).toContainText("kotlin.Int");
  await expect(page).toHaveURL(shared);

  // A second device, which has made no choice of its own.
  const other = await newDevice({ storageState: adminState });
  await other.goto(shared);
  const theirs = other.getByRole("list", { name: "Depends on" });
  await expect(theirs).toContainText("kotlin.Int");
  await other.getByRole("switch", { name: "Libraries" }).click();
  await expect(other).toHaveURL(/\/element#key=/);
  await expect(theirs).not.toContainText("kotlin.Int");
});

test("the files that were not read say why", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${journey.id}`);
  await pages(page).getByRole("link", { name: "Files" }).click();
  const files = page.getByRole("table", { name: "Files" });
  const file = (path: string) => files.getByRole("row").filter({ hasText: path });
  await expect(file("shop/core/Catalogue.kt")).toContainText("Too large to parse");
  await expect(file("docs/Customer.kt")).toContainText("A link, which is not followed");
  await expect(file("vendor/lib")).toContainText("A submodule, which is not read");
  await expect(file("shop/core/Draft.kt")).toContainText("Has syntax errors");

  await page.getByRole("button", { name: /^Filters/ }).click();
  await page.getByRole("combobox", { name: "Read", exact: true }).click();
  await page.getByRole("option", { name: "Skipped" }).click();
  // The header and the three.
  await expect(files.getByRole("row")).toHaveCount(4);
});

test("a second index keeps the first readable, and can be cancelled", async ({ adminPage: page }) => {
  test.slow(); // two thousand files, indexed once and then again until it is cancelled
  const repository = await freshRepository("large");
  await page.goto(`/repositories/${repository.id}`);
  await expect(fact(page, "Files indexed")).toHaveText("2,000");
  await expect(fact(page, "Lines read")).toHaveText("106,000");

  const again = page.getByRole("button", { name: "Index now" });
  await again.click();
  // Waiting or reading: which of the two the page shows when it next asks is chance.
  await expect(page.getByText(/^(Waiting for the worker|Reading the code)$/)).toBeVisible();
  await expect(
    page.getByText(/Results come from the earlier index of commit [0-9a-f]+, made .+, and stay readable\./),
  ).toBeVisible();
  await expect(again).toBeDisabled();
  await expect(fact(page, "Files indexed")).toHaveText("2,000");
  await page.getByRole("button", { name: /^Cancel index job \d+$/ }).click();
  await expect(page.getByText("Cancellation requested", { exact: true })).toBeVisible();

  await expect(page.getByText("The last index was cancelled")).toBeVisible();
  await expect(page.getByRole("table", { name: "Index jobs" }).getByRole("row").nth(1)).toContainText("Cancelled");
  await expect(again).toBeEnabled();
  await expect(fact(page, "Lines read")).toHaveText("106,000");
  await pages(page).getByRole("link", { name: "Elements" }).click();
  await expect(page.getByRole("table", { name: "Elements" }).getByRole("row").nth(1)).toBeVisible();
  await expect(page.getByText("The last index was cancelled")).toBeVisible();
});

test("a place and a commit lead to the source control, at the indexed commit", async ({ adminPage: page }) => {
  const { token } = await admin();
  const { body } = await call("getRepository", { token, params: { id: journey.id }, expect: 200 });
  const commit: string = body.currentRevision.commit.id;
  const repository = "https://github.com/Made-Up-Org/Journey";
  const file = `${repository}/blob/${commit}`;
  const order = "core/src/main/kotlin/shop/core/Order.kt";
  // The addresses are read and never followed: the host is not asked for anything.
  const link = (name: string) => page.getByRole("link", { name, exact: true });

  await page.goto(`/repositories/${journey.id}`);
  await expect(fact(page, "Source links")).toHaveText(`${repository}GitHub, detected from the origin remote`);
  const read = link(`Open commit ${commit.slice(0, 10)} in github.com/Made-Up-Org/Journey`);
  await expect(read).toHaveAttribute("href", `${repository}/commit/${commit}`);
  await expect(read).toHaveAttribute("target", "_blank");
  await expect(read).toHaveAttribute("rel", "noopener noreferrer");

  await pages(page).getByRole("link", { name: "Files", exact: true }).click();
  await expect(link(`Open ${order} in github.com/Made-Up-Org/Journey`)).toHaveAttribute("href", `${file}/${order}`);
  const files = page.getByRole("table", { name: "Files" });
  await expect(files.getByRole("row").filter({ hasText: "vendor/lib" })).toBeVisible();
  await expect(files.getByRole("row").filter({ hasText: "vendor/lib" }).getByRole("link")).toHaveCount(0);

  await pages(page).getByRole("link", { name: "Elements", exact: true }).click();
  await page.getByRole("button", { name: /^Filters/ }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Order");
  await page.getByRole("table", { name: "Elements" }).getByRole("link", { name: "Order", exact: true }).click();
  await dialog(page, "Order");
  await expect(link(`Open ${order}:3-5 in github.com/Made-Up-Org/Journey`)).toHaveAttribute("href", `${file}/${order}#L3-L5`);
});

for (const scheme of ["light", "dark"] as const) {
  test(`the pages of an indexed repository pass axe in the ${scheme} scheme`, async ({ newDevice, adminState }) => {
    test.slow(); // six scans
    const page = await newDevice({ colorScheme: scheme, storageState: adminState });
    await page.goto(`/repositories/${journey.id}`);
    await expectScheme(page, scheme);
    await expect(fact(page, "Lines read")).toHaveText("147");
    await scan(page, "the overview");

    await pages(page).getByRole("link", { name: "Elements" }).click();
    const elements = page.getByRole("table", { name: "Elements" });
    const order = elements.getByRole("link", { name: "Order", exact: true });
    await expect(order).toBeVisible();
    await scan(page, "the elements");
    await order.click();
    const element = await dialog(page, "Order");
    await expect(element.getByRole("list", { name: "Depends on" })).toBeVisible();
    await scan(page, "an element");
    await page.keyboard.press("Escape");
    await expect(element).toBeHidden();

    await pages(page).getByRole("link", { name: "Files" }).click();
    await expect(page.getByRole("table", { name: "Files" }).getByRole("row").nth(1)).toBeVisible();
    await scan(page, "the files");

    await pages(page).getByRole("link", { name: "Graph" }).click();
    const box = page.getByRole("button", { name: /^shop\.app package, Namespace$/ });
    await expect(box).toBeVisible();
    await scan(page, "the graph");
    // By keyboard: E goes to a dependency of the focused element.
    await box.focus();
    await page.keyboard.press("e");
    const dependency = await dialog(page, "Dependency");
    await expect(dependency.getByRole("listitem").first()).toBeVisible();
    await scan(page, "a dependency");
  });
}
