// Which files of a repository keep changing together. It only reads the repository `habits` of ../fixtures/repos.sh.
import { habitsRepository } from "../contract/support.mjs";
import { dialog, expect, expectScheme, scan, test } from "./helpers";

test.describe.configure({ mode: "default" });

let habits: { id: number };

test.beforeAll(async () => {
  test.setTimeout(90_000);
  habits = await habitsRepository();
});

const DISCOUNT = "src/main/kotlin/till/Discount.kt";
const REFUND = "src/main/kotlin/till/Refund.kt";

test("two files without a dependency that change together, down to the commits", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${habits.id}`);
  await page.getByRole("navigation", { name: "Repository pages" }).getByRole("link", { name: "Change together" }).click();
  const view = (name: string) => page.getByRole("group", { name: "Views" }).getByRole("button", { name, exact: true });
  const rows = page.getByRole("table", { name: "Change together" }).getByRole("row");
  await expect(view("Hidden links")).toHaveAttribute("aria-pressed", "true");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(1)).toContainText("Refund.kt");
  await expect(rows.nth(1)).toContainText("5 of 5 (100%)");
  await expect(rows.nth(1)).toContainText("nothing found");

  await page.getByRole("button", { name: `Commits that changed ${DISCOUNT} and ${REFUND}`, exact: true }).click();
  const commits = page.getByRole("list", { name: `Commits that changed both ${DISCOUNT} and ${REFUND}` });
  await expect(commits.getByRole("listitem")).toHaveCount(5);
  await expect(commits).toContainText("feat: round 5");

  // A pair with a file that is not read is told apart from one between which nothing was found.
  await view("With unread files").click();
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(1)).toContainText("cannot be told");
  await view("All pairs").click();
  await expect(rows).toHaveCount(16);
});

test("a file says what it changes together with", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${habits.id}/co-changes`);
  await page.getByRole("table", { name: "Change together" }).getByRole("link", { name: DISCOUNT, exact: true }).click();
  const element = await dialog(page, "Discount.kt");
  await element.getByRole("tab", { name: "Measures" }).click();
  const others = element.getByRole("list", { name: "Changes together with", exact: true });
  await expect(others.getByRole("link", { name: REFUND, exact: true })).toHaveAttribute("href", /\/element\?revision=\d+&id=\d+$/);
  await expect(others).toContainText("Changed together in 5 commits");
  await expect(others).not.toContainText("README.md");
  await element.getByRole("button", { name: "Show them", exact: true }).click();
  await expect(others).toContainText("README.md");
});

for (const scheme of ["light", "dark"] as const) {
  test(`the pairs pass axe in the ${scheme} scheme`, async ({ newDevice, adminState }) => {
    const page = await newDevice({ colorScheme: scheme, storageState: adminState });
    await page.goto(`/repositories/${habits.id}/co-changes`);
    await expectScheme(page, scheme);
    await page.getByRole("button", { name: `Commits that changed ${DISCOUNT} and ${REFUND}`, exact: true }).click();
    await expect(page.getByText("feat: round 5")).toBeVisible();
    await scan(page, "the pairs with the commits of one");
    await page.getByRole("link", { name: DISCOUNT, exact: true }).click();
    const element = await dialog(page, "Discount.kt");
    await element.getByRole("tab", { name: "Measures" }).click();
    await expect(element.getByRole("list", { name: "Changes together with", exact: true })).toBeVisible();
    await scan(page, "what a file changes together with");
  });
}
