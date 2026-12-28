// The dependency graph of a small code base whose dependencies are counted by hand
// (../fixtures/shared, shared.expected.mjs). `shared` is only read; `redrawn`, a copy of it, is this
// spec's own, for the journey that indexes it again. `mixed` has a server in Kotlin and a web app. The groups of files
// are looked at on `hub`, where six files of two packages use a seventh.
import { admin, call, endedJob, hubRepository, mixedRepository, sharedRepository } from "../contract/support.mjs";
import { dialog, expect, expectScheme, freshRepository, scan, test } from "./helpers";
import type { Page } from "@playwright/test";

let shared: { id: number };

test.beforeAll(async () => {
  test.setTimeout(90_000);
  shared = await sharedRepository();
});

const canvas = (page: Page) => page.getByRole("group", { name: /^Dependency graph\./ });
/** A box by how its accessible name begins: the element's full name, then its kind. */
const node = (page: Page, name: RegExp) => canvas(page).getByRole("button", { name });
/** A line's label, by the two ends and the counts that its accessible name holds. */
const edge = (page: Page, name: RegExp) => canvas(page).getByRole("button", { name });
const level = (page: Page, name: string) => page.getByRole("radio", { name, exact: true });
const scope = (page: Page) => page.getByRole("navigation", { name: "Scope" });
const leftOut = (page: Page) => page.getByRole("region", { name: "What this picture leaves out" });

const APP = /^shop\.app package, Namespace$/;
const CORE = /^shop\.core package, Namespace$/;
const INTO_CORE =
  /: shop\.app to shop\.core\. Import 6 \(exact\), Call or reference 4 \(exact\), Type use 3 \(exact\)$/;

test("the graph opens on packages and says what it leaves out", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${shared.id}`);
  await page.getByRole("link", { name: "Open the graph" }).click();
  await expect(level(page, "Packages and folders")).toBeChecked();
  await expect(scope(page)).toHaveText("Whole repository");
  await expect(leftOut(page)).toContainText("Libraries and test code are left out.");
  await expect(leftOut(page)).toContainText(/Unresolved: \d+ of \d+ references written here\. No line stands for them\./);

  await expect(node(page, APP)).toBeVisible();
  await expect(node(page, CORE)).toBeVisible();
  await expect(node(page, /^shop\.core\.util package, Namespace$/)).toBeVisible();
  await expect(canvas(page)).toHaveAccessibleName(/dependencies: 3\.$/);
  // Each label can be pressed: none lies under another. A trial presses nothing.
  for (const name of [
    INTO_CORE,
    /: shop\.app to shop\.core\.util\. Call or reference 1 \(exact\), Import 1 \(exact\)$/,
    /: shop\.core\.util to shop\.core\. Access 1 \(exact\), Extension 1 \(exact\), Import 1 \(exact\)$/,
  ]) {
    await edge(page, name).click({ trial: true });
  }

  await leftOut(page).getByRole("button", { name: "Show libraries and test code" }).click();
  await expect(node(page, /^shop\.app package test, Namespace$/)).toBeVisible();
  await expect(node(page, /^kotlin external package\b/)).toBeVisible();
  await expect(leftOut(page)).not.toContainText("left out");
});

test("a web app stands beside its server, by its folders", async ({ adminPage: page }) => {
  const mixed = await mixedRepository();
  await page.goto(`/repositories/${mixed.id}/graph`);
  await expect(node(page, /^mixed package, Namespace$/)).toBeVisible();
  await expect(node(page, /src\/pages directory, Namespace$/)).toBeVisible();
  // Through `api/index.ts`, which only hands the names on, to the file that declares them.
  await edge(page, /src\/pages to .*src\/api\./).click();
  const places = await dialog(page, "Dependency");
  await expect(places.getByText(/Orders\.tsx/).first()).toBeVisible();
});

test("an element opens into what it holds, and Back returns", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${shared.id}/graph`);
  await node(page, APP).dblclick();
  await expect(level(page, "Files")).toBeChecked();
  await expect(page).toHaveURL(/[?&]scope=\d+/);
  await expect(scope(page).getByText("shop.app", { exact: true })).toBeVisible();
  await expect(node(page, /^Main\.kt file, File$/)).toBeVisible();
  // What the package depends on stays in the picture, marked as not part of it.
  await expect(node(page, /^shop\.core package, Namespace, outside the scope$/)).toBeVisible();
  // The one name of this package that nothing declares.
  await expect(leftOut(page)).toContainText(/Unresolved: 1 of \d+ references written here\./);

  await page.goBack();
  await expect(level(page, "Packages and folders")).toBeChecked();
  await expect(scope(page)).toHaveText("Whole repository");
  await expect(page).not.toHaveURL(/[?&]scope=/);

  // By keyboard: Shift+Enter opens, and the breadcrumbs lead back up.
  await node(page, APP).focus();
  await page.keyboard.press("Shift+Enter");
  await expect(node(page, /^Main\.kt file, File$/)).toBeVisible();
  await scope(page).getByRole("button", { name: "Whole repository" }).click();
  await expect(level(page, "Files")).toBeChecked();
  await expect(node(page, /^Customer\.kt file, File$/)).toBeVisible();
});

test("an edge lists the places that make it, with their file and line", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${shared.id}/graph`);
  await node(page, APP).dblclick();
  await edge(page, /: Main\.kt to shop\.core\. /).click();

  const open = await dialog(page, "Dependency");
  await expect(open.getByRole("region", { name: "From" })).toContainText("app/src/main/kotlin/shop/app/Main.kt");
  await expect(open.getByRole("region", { name: "To" })).toContainText("shop.core");
  await expect(open.getByText("Places listed: 7 of 7.")).toBeVisible();
  const places = open.getByRole("listitem");
  await expect(places).toHaveCount(7);
  for (const [line, what] of [
    [3, "Main.kt imports Book"],
    [4, "Main.kt imports Customer"],
    [5, "Main.kt imports Order"],
    [9, "main instantiates Customer"],
    [10, "main instantiates Order"],
    [10, "main instantiates Book"],
    [12, "main calls total"],
  ] as const) {
    await expect(places.filter({ hasText: what })).toContainText(`app/src/main/kotlin/shop/app/Main.kt:${line}`);
  }

  await page.keyboard.press("Escape");
  await expect(open).toBeHidden();
});

test("filters that hide every dependency say so, and can be undone", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${shared.id}/graph`);
  await expect(edge(page, INTO_CORE)).toBeVisible();
  await page.getByRole("button", { name: /^Filters/ }).click();
  // A chip's checkbox is hidden behind its label, which is what a pointer presses.
  const certainty = page.getByRole("group", { name: "Certainty" });
  const press = (name: string) => certainty.getByText(name, { exact: true }).click();
  for (const name of ["exact", "container only", "candidate"]) await press(name);

  await expect(page.getByText("Every certainty is switched off.")).toBeVisible();
  await expect(canvas(page)).toHaveCount(0);
  // The open filters have this button too; the one under the message comes after.
  await page.getByRole("button", { name: "Back to the default filters" }).last().click();
  await expect(edge(page, INTO_CORE)).toBeVisible();

  // Every line between these packages is exact, so candidates alone leave the boxes and no line.
  for (const name of ["exact", "container only"]) await press(name);
  await expect(certainty.getByRole("checkbox", { name: "candidate" })).toBeChecked();
  await expect(certainty.getByRole("checkbox", { name: "exact" })).not.toBeChecked();
  await expect(leftOut(page)).toContainText("No dependency is left after the filters on dependencies.");
  await expect(canvas(page)).toHaveAccessibleName(/dependencies: 0\.$/);
  await expect(node(page, APP)).toBeVisible();
});

test("an address of an older index starts from the top and says so", async ({ adminPage: page, problems }) => {
  const repository = await freshRepository("redrawn");
  await page.goto(`/repositories/${repository.id}/graph`);
  await node(page, APP).dblclick();
  await expect(node(page, /^Main\.kt file, File$/)).toBeVisible();
  const older = page.url();
  // Away from the page, so that the new index is met through the address alone.
  await page.goto("/repositories");

  const { token } = await admin();
  const asked = await call("requestIndexJob", { token, params: { id: repository.id }, expect: 202 });
  await endedJob(asked.body.job.id);
  const { body } = await call("getRepository", { token, params: { id: repository.id }, expect: 200 });
  const current = body.currentRevision.id;
  expect(current).not.toBe(repository.currentRevision.id);

  await page.goto(older);
  await expect(page.getByText("A newer index replaced the one in the address, so the graph starts from the top.")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`[?&]revision=${current}(&|$)`));
  await expect(page).not.toHaveURL(/[?&]scope=/);
  await expect(scope(page)).toHaveText("Whole repository");
  await expect(node(page, /^Main\.kt file, File$/)).toBeVisible();

  // An element that the index does not have.
  problems.expectFailure(404, `/api/v1/revisions/${current}/elements/999999999`);
  await page.goto(`/repositories/${repository.id}/graph?revision=${current}&level=FILE&scope=999999999`);
  await expect(page.getByText("That place is not in this index, so the graph starts from the top.")).toBeVisible();
  await expect(scope(page)).toHaveText("Whole repository");
});

const groups = (page: Page) => page.getByRole("group", { name: /^Files in groups\./ });
const square = (page: Page, name: RegExp) => groups(page).getByRole("button", { name });
const RATES = /^Rates\.kt, package hub\.rates, /;
/** The radio itself is hidden: its word is what is pressed. */
const choose = (page: Page, setting: string, value: string) =>
  page.getByRole("radiogroup", { name: setting }).getByText(value, { exact: true }).click();

test("the files stand in groups, by coupling and by package", async ({ adminPage: page }) => {
  const hub = await hubRepository();
  await page.goto(`/repositories/${hub.id}/graph`);
  await choose(page, "Picture", "Groups");
  await expect(page).toHaveURL(/[?&]view=groups/);
  await expect(page.getByRole("radio", { name: "Coupling", exact: true })).toBeChecked();
  await expect(groups(page).locator("[data-file]")).toHaveCount(7);
  await expect(page.getByText(/^7 files from 3 packages, in \d+ groups?\. Left out: 1 test file\.$/)).toBeVisible();

  await choose(page, "Group by", "Package");
  await expect(page).toHaveURL(/[?&]by=package/);
  await expect(groups(page).getByRole("heading", { level: 3 })).toHaveCount(3);

  await square(page, RATES).click();
  const element = await dialog(page, "Rates.kt");
  await page.keyboard.press("Escape");
  await expect(element).toBeHidden();

  await page.reload();
  await expect(page.getByRole("radio", { name: "Package", exact: true })).toBeChecked();
  await expect(square(page, RATES)).toBeVisible();
});

for (const scheme of ["light", "dark"] as const) {
  test(`the groups pass axe in the ${scheme} scheme`, async ({ newDevice, adminState }) => {
    const hub = await hubRepository();
    const page = await newDevice({ colorScheme: scheme, storageState: adminState });
    await page.goto(`/repositories/${hub.id}/graph?view=groups`);
    await expectScheme(page, scheme);
    await square(page, RATES).hover();
    await expect(page.getByRole("tooltip")).toBeVisible();
    await page.getByRole("button", { name: "The same as a table" }).click();
    await scan(page, "the groups");
  });
}
