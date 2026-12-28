// What an indexed repository says about how hard its code is to read. It only reads the `shared` repository, whose
// hardest function is `discount`, with a score of 7 counted by hand (../fixtures/shared.expected.mjs).
import type { Page } from "@playwright/test";
import { sharedRepository } from "../contract/support.mjs";
import { dialog, expect, expectScheme, scan, test } from "./helpers";

test.describe.configure({ mode: "default" });

let shared: { id: number };

test.beforeAll(async () => {
  test.setTimeout(90_000);
  shared = await sharedRepository();
});

/** The value of one named question or number, as the pages list them. */
const fact = (page: Page, label: string) =>
  page
    .locator("dl > div")
    .filter({ has: page.getByRole("term").filter({ hasText: new RegExp(`^${label}$`) }) })
    .getByRole("definition")
    .first();

test("from the hardest function on the overview to the lines that make it so", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${shared.id}`);
  await expect(page.getByRole("heading", { name: "Measures", exact: true })).toBeVisible();
  const hardest = fact(page, "Hardest to read");
  await expect(hardest).toContainText("Cognitive score: 7");
  await expect(page.getByRole("img", { name: /Chart of how many functions have each cognitive score/ })).toBeVisible();
  await page.getByRole("button", { name: "Show the numbers" }).click();
  await expect(
    page.getByRole("table", { name: "Functions by score" }).getByRole("row", { name: "7 1", exact: true }),
  ).toBeVisible();

  // The name is a link to the function's page. A middle click and a Cmd or Ctrl click open that in a new tab, and
  // leave this page as it was; a plain Enter, like a plain click, opens the panel here.
  const discount = hardest.getByRole("link", { name: "discount", exact: true });
  const newTab: Parameters<typeof discount.click>[0][] = [{ button: "middle" }, { modifiers: ["ControlOrMeta"] }];
  for (const how of newTab) {
    const [tab] = await Promise.all([page.context().waitForEvent("page"), discount.click(how)]);
    await expect(tab.getByRole("heading", { level: 2, name: "discount" })).toBeVisible();
    await tab.close();
  }
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/repositories/${shared.id}$`));

  await discount.focus();
  await page.keyboard.press("Enter");
  const element = await dialog(page, "discount");
  await element.getByRole("tab", { name: "Measures" }).click();
  await expect(fact(page, "Total score")).toHaveText("7");
  await expect(fact(page, "Cyclomatic complexity")).toHaveText("6");
  await expect(fact(page, "Deepest nesting")).toHaveText("2");
  const constructs = element.getByRole("table", { name: "What adds to the score of its own code" });
  // Line 7 has the branch and the run of `&&` in its condition.
  await expect(constructs.getByRole("row").filter({ hasText: "Pricing.kt:7" })).toHaveCount(2);
  await expect(constructs).toContainText("Loop");
  await expect(constructs).toContainText("Switch (when)");
  // The second commit of the repository changed it.
  await element.getByRole("button", { name: "Commits", exact: true }).click();
  await expect(element.getByRole("list", { name: "Commits that changed it" })).toContainText("A shop");
  await page.keyboard.press("Escape");
  await expect(element).toBeHidden();
});

test("the views of the element list, reached from the overview and chosen on the page", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${shared.id}`);
  await page.getByRole("link", { name: "Show the list: Hardest to read" }).click();
  const views = page.getByRole("group", { name: "Views" });
  const view = (name: string) => views.getByRole("button", { name, exact: true });
  const rows = page.getByRole("table", { name: "Elements" }).getByRole("row");
  await expect(view("Hardest to read")).toHaveAttribute("aria-pressed", "true");
  await expect(rows.nth(1)).toContainText("discount");
  await expect(page).toHaveURL(new RegExp(`/repositories/${shared.id}/elements$`));

  await view("Most depended on").click();
  await expect(view("Most depended on")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Only types are listed, without test code.")).toBeVisible();
  await expect(rows.nth(1)).toBeVisible();
  await view("Hotspots").click();
  await expect(rows.nth(1)).toContainText("discount");
  // By keyboard, and the choice is still there after a reload.
  await view("Hardest to read").focus();
  await page.keyboard.press("Enter");
  await expect(rows.nth(1)).toContainText("discount");
  await page.reload();
  await expect(view("Hardest to read")).toHaveAttribute("aria-pressed", "true");
});

for (const scheme of ["light", "dark"] as const) {
  test(`the measures pass axe in the ${scheme} scheme`, async ({ newDevice, adminState }) => {
    const page = await newDevice({ colorScheme: scheme, storageState: adminState });
    await page.goto(`/repositories/${shared.id}`);
    await expectScheme(page, scheme);
    await expect(page.getByRole("img", { name: /Chart of how many functions/ })).toBeVisible();
    await page.getByRole("button", { name: "Show the numbers" }).click();
    await scan(page, "the overview with the numbers of the chart");

    await page.getByRole("link", { name: "Show the list: Hardest to read" }).click();
    const found = page.getByRole("table", { name: "Elements" }).getByRole("link", { name: "discount", exact: true });
    await expect(found).toBeVisible();
    await scan(page, "a view of the elements");
    await found.click();
    const element = await dialog(page, "discount");
    await element.getByRole("tab", { name: "Measures" }).click();
    await expect(element.getByRole("table", { name: "What adds to the score of its own code" })).toBeVisible();
    await element.getByRole("button", { name: "Commits", exact: true }).click();
    await expect(element.getByRole("list", { name: "Commits that changed it" })).toBeVisible();
    await scan(page, "the measures of an element");
  });
}
