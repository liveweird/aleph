// The period of history a repository's pages count. It only reads the repository `habits` of ../fixtures/repos.sh, whose
// commits are all of 2024-01-01: the last 30 days of its indexed commit hold every one of them, however late it is today.
import type { Page } from "@playwright/test";
import { habitsRepository } from "../contract/support.mjs";
import { dialog, expect, expectScheme, scan, test } from "./helpers";

test.describe.configure({ mode: "default" });

let habits: { id: number };

test.beforeAll(async () => {
  test.setTimeout(90_000);
  habits = await habitsRepository();
});

const control = (page: Page) => page.getByRole("combobox", { name: "Period of history" });
const pairs = (page: Page) => page.getByRole("table", { name: "Change together" }).getByRole("row");

async function choose(page: Page, option: string): Promise<void> {
  await control(page).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

test("the last 30 days are counted back from the indexed commit, and kept from page to page", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${habits.id}/co-changes`);
  await expect(pairs(page)).toHaveCount(3);
  await expect(control(page)).toHaveValue("Whole history");

  await choose(page, "Last 30 days");
  await expect(page).toHaveURL(/\/co-changes\?last=30d$/);
  await expect(
    page.getByText("History numbers count Dec 3, 2023 to Jan 1, 2024: counted back from the indexed commit, not from today."),
  ).toBeVisible();
  await expect(page.getByText("6 commits in this period.")).toBeVisible();
  await expect(pairs(page)).toHaveCount(3);
  await expect(page.getByRole("columnheader", { name: "Lift" })).toHaveCount(0);

  await page.getByRole("navigation", { name: "Repository pages" }).getByRole("link", { name: "Elements" }).click();
  await expect(page).toHaveURL(/\/elements\?last=30d$/);
  await expect(control(page)).toHaveValue("Last 30 days");
  await page.getByRole("group", { name: "Views" }).getByRole("button", { name: "Hotspots", exact: true }).click();
  await expect(page.getByText(/those that did not change in it come last/)).toBeVisible();
  const elements = page.getByRole("table", { name: "Elements" });
  await expect(elements.getByRole("link", { name: "open", exact: true })).toBeVisible();
  await expect(elements.getByRole("columnheader", { name: "Recent changes" })).toHaveCount(0);

  // The address holds the period, so a reload and whoever gets the link see the same.
  await page.reload();
  await expect(control(page)).toHaveValue("Last 30 days");
});

test("two dates with no commit between them, and back to the whole history", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${habits.id}/co-changes`);
  await choose(page, "Between two dates…");
  const dates = await dialog(page, "Between two dates…");
  await dates.getByLabel("From", { exact: true }).fill("2024-01-02");
  await dates.getByLabel("To", { exact: true }).fill("2024-01-31");
  await dates.getByRole("button", { name: "Apply", exact: true }).click();

  await expect(page).toHaveURL(/\/co-changes\?since=2024-01-02&until=2024-01-31$/);
  await expect(page.getByText("History numbers count Jan 2, 2024 to Jan 31, 2024.")).toBeVisible();
  const table = page.getByRole("table", { name: "Change together" });
  await expect(table).toContainText("No commit was written in this period.");

  // By keyboard: the control that chose the period takes the focus when the button goes away.
  await table.getByRole("button", { name: "Show the whole history" }).focus();
  await page.keyboard.press("Enter");
  await expect(pairs(page)).toHaveCount(3);
  await expect(control(page)).toHaveValue("Whole history");
  await expect(control(page)).toBeFocused();
  await expect(page).toHaveURL(new RegExp(`/repositories/${habits.id}/co-changes$`));
});

test("a period and libraries share the address", async ({ adminPage: page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  const libraries = page.getByRole("switch", { name: "Libraries" });
  const views = page.getByRole("navigation", { name: "Repository pages" });
  await page.goto(`/repositories/${habits.id}/elements?last=30d`);
  await page.getByRole("button", { name: /Filters/ }).click();
  await libraries.click();
  await expect(page).toHaveURL(/\/elements\?last=30d&external=on$/);

  await choose(page, "Last 90 days");
  await expect(page).toHaveURL(/\/elements\?external=on&last=90d$/);
  await page.reload();
  await expect(control(page)).toHaveValue("Last 90 days");
  await expect(page).toHaveURL(/\/elements\?external=on&last=90d$/);

  await views.getByRole("link", { name: "Change together" }).click();
  await expect(page).toHaveURL(/\/co-changes\?last=90d$/);
  await views.getByRole("link", { name: "Elements" }).click();
  await expect(page).toHaveURL(/\/elements\?last=90d&external=on$/);
  await views.getByRole("link", { name: "Elements" }).click();
  await page.goBack();
  await expect(page).toHaveURL(/\/co-changes\?last=90d$/);

  await page.goForward();
  const till = page.getByRole("table", { name: "Elements" }).getByRole("link", { name: "Till", exact: true });
  await page.goto((await till.getAttribute("href"))!);
  await expect(page.getByRole("heading", { level: 2, name: "Till" })).toBeVisible();
  await expect(page).toHaveURL(/\/element\?(?=.*external=on)(?=.*last=90d).*#key=/);
  await page.getByRole("button", { name: "Copy link", exact: true }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("/element?external=on#key=");
});

for (const scheme of ["light", "dark"] as const) {
  test(`a period passes axe in the ${scheme} scheme`, async ({ newDevice, adminState }) => {
    const page = await newDevice({ colorScheme: scheme, storageState: adminState });
    await page.goto(`/repositories/${habits.id}/co-changes?last=30d`);
    await expectScheme(page, scheme);
    await expect(page.getByText("6 commits in this period.")).toBeVisible();
    await scan(page, "the pairs of a period");
    await choose(page, "Between two dates…");
    await dialog(page, "Between two dates…");
    await scan(page, "the two dates of a period");
  });
}
