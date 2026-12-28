// Where the changes that reached many others were made, as pictures: the code map, the reach of one file and the mark on
// the graph. It only reads the repository `hub` of ../fixtures/repos.sh.
import { hubRepository } from "../contract/support.mjs";
import { dialog, expect, expectScheme, scan, test } from "./helpers";
import type { Page } from "@playwright/test";

test.describe.configure({ mode: "default" });

let hub: { id: number };

test.beforeAll(async () => {
  test.setTimeout(90_000);
  hub = await hubRepository();
});

const map = (page: Page) => page.getByRole("group", { name: /^Code map\./ });
/** The radio itself is hidden: its word is what is pressed. */
const toFiles = (page: Page) => page.getByRole("radiogroup", { name: "Level" }).getByText("Files", { exact: true }).click();
const reach = (page: Page) => page.getByRole("group", { name: /^What the changes of Rates\.kt reached\./ });

test("the map shows where the changes that reached many are, and goes into a package", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${hub.id}`);
  await page.getByRole("navigation", { name: "Repository pages" }).getByRole("link", { name: "Map", exact: true }).click();
  const rates = map(page).getByRole("button", { name: /^\d[\d.]* Rates\.kt: Recent changes that reached many 2\.0\./ });
  await expect(rates).toBeVisible();
  await expect(rates).not.toHaveAttribute("data-shade", "0");
  await expect(map(page).getByRole("button", { name: /^North\.kt: Recent changes that reached many 0\./ })).toHaveAttribute("data-shade", "0");
  await expect(page.getByText(/^7 files, \d+ lines\. Test code is not shown\.$/)).toBeVisible();

  await page.getByText("Used by", { exact: true }).click();
  await expect(map(page).getByRole("button", { name: /^\d[\d.]* Rates\.kt: Used by 6\./ })).toBeVisible();
  await expect(page).toHaveURL(/measure=fanIn/);

  await map(page).getByRole("button", { name: /^hub\.desks: 3 files/ }).dblclick();
  await expect(page).toHaveURL(/[?&]scope=\d+/);
  await expect(map(page).getByRole("button", { name: /^\d[\d.]* Rates\.kt/ })).toHaveCount(0);
  await expect(map(page).getByRole("button", { name: /^North\.kt: Used by 0\./ })).toBeVisible();
  await page.goBack();
  await expect(map(page).getByRole("button", { name: /^\d[\d.]* Rates\.kt: Used by 6\./ })).toBeVisible();
});

test("a file of the map says what its changes reached, and through what", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${hub.id}/map`);
  await map(page).getByRole("button", { name: /^\d[\d.]* Rates\.kt: Recent changes that reached many 2\.0\./ }).click();
  const element = await dialog(page, "Rates.kt");
  await element.getByRole("tab", { name: "Measures" }).click();
  await element.getByRole("link", { name: "Show what its changes reached" }).click();

  // Nobody outside calls `base`: they call the public function in front of it.
  const base = reach(page).getByRole("button", { name: /Rates\.base, line \d+\. Changes: 2\. Files reached: 6, of them by direct use: 0\.$/ });
  await expect(base).toBeVisible();
  const rome = reach(page).getByRole("button", { name: /Rome\.kt\. Changes that reached it: 3\.$/ });
  const north = reach(page).getByRole("button", { name: /North\.kt\. Changes that reached it: 2\.$/ });
  await expect(rome).toBeVisible();
  await reach(page).getByRole("button", { name: /Rates\.rare, line/ }).click();
  await expect(north).toHaveAttribute("data-off", "true");
  await expect(rome).not.toHaveAttribute("data-off");
  await page.getByRole("button", { name: "Let go" }).click();

  const commits = page.getByRole("list", { name: "The changes that reached 5 or more" });
  await expect(commits.getByRole("listitem")).toHaveCount(2);
  await expect(commits.getByRole("listitem").first()).toContainText("feat: the base is three");
  await expect(commits.getByRole("listitem").first()).toContainText("reached 6, most through base");
  // What a change reached most through is a link to that function's page.
  await commits.getByRole("listitem").first().getByRole("link", { name: "base", exact: true }).click();
  await dialog(page, "base");
});

test("the list has the same files, the strongest first", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${hub.id}/map`);
  // A name of the list beside the map is a link that opens the panel here.
  await page.getByRole("region", { name: "Strongest here" }).getByRole("link").first().click();
  await dialog(page, "Rates.kt");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("link", { name: "The whole list" }).click();
  await expect(page.getByRole("button", { name: "Shared code that keeps changing" })).toHaveAttribute("aria-pressed", "true");
  const rows = page.getByRole("table", { name: "Elements" }).getByRole("row");
  await expect(rows).toHaveCount(8);
  await expect(rows.nth(1)).toContainText("Rates.kt");
  await expect(rows.nth(1)).toContainText("2.0 of 2");
});

test("the graph marks each file with a chosen measure", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${hub.id}/graph`);
  await toFiles(page);
  await page.getByRole("combobox", { name: "Mark" }).selectOption("Used by");
  const graph = page.getByRole("group", { name: /^Dependency graph\./ });
  const rates = graph.getByRole("button", { name: /Rates\.kt file 6, File, Used by: 6$/ });
  await expect(rates).toBeVisible();
  await expect(rates).toContainText("6");
  await expect(graph.getByRole("button", { name: /North\.kt file 0, File, Used by: 0$/ })).toBeVisible();
});

for (const scheme of ["light", "dark"] as const) {
  test(`the pictures pass axe in the ${scheme} scheme`, async ({ newDevice, adminState }) => {
    const page = await newDevice({ colorScheme: scheme, storageState: adminState });
    await page.goto(`/repositories/${hub.id}/map`);
    await expectScheme(page, scheme);
    await expect(map(page).getByRole("button", { name: /Rates\.kt/ })).toBeVisible();
    await scan(page, "the code map");
    await page.goto(`/repositories/${hub.id}/map/reach`);
    await expect(reach(page)).toBeVisible();
    await scan(page, "the reach of a file");
    await reach(page).getByRole("button", { name: /Rates\.rare, line/ }).click();
    await scan(page, "the reach with one chosen");
    await page.goto(`/repositories/${hub.id}/graph`);
    await toFiles(page);
    await page.getByRole("combobox", { name: "Mark" }).selectOption("Used by");
    await expect(page.getByRole("button", { name: /Rates\.kt file 6, File, Used by: 6$/ })).toBeVisible();
    await scan(page, "the marked graph");
  });
}
