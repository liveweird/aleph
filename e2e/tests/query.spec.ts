// Asking with a query, on the element list and on the graph, over `shared` (../fixtures/shared), which is only read.
import { readFileSync } from "node:fs";
import { admin, call, sharedRepository } from "../contract/support.mjs";
import { expect, expectScheme, scan, test } from "./helpers";
import type { Page } from "@playwright/test";

let shared: { id: number; currentRevision: { id: number } };

test.beforeAll(async () => {
  test.setTimeout(90_000);
  shared = await sharedRepository();
});

const HANDLERS = "MATCH (a:type)-[:implements]->(h:type {name: 'Handler'}) RETURN a, h";
const NESTED =
  "MATCH (t:type)-[:contains]->(f:callable) WHERE t.name IN ['Order', 'Item'] AND f.name IN ['total', 'price'] RETURN t, f";
const UNCALLED = "MATCH (f:callable) WHERE NOT EXISTS { (f)<-[:calls]-() } RETURN f";
const WRONG = "MATCH (a:typ) RETURN a";

const fragment = (query: string) => `#query=${encodeURIComponent(query)}`;
const editor = (page: Page) => page.getByRole("textbox", { name: /^(Query|Zapytanie)$/ });
const canvas = (page: Page) => page.getByRole("group", { name: /^Dependency graph\./ });
const node = (page: Page, name: RegExp) => canvas(page).getByRole("button", { name });
const found = (page: Page, count: number) => page.getByText(`The query found ${count} elements.`);

/** The queries the editor offers, read from the web app's own list of them. */
function examples(): string[] {
  const source = readFileSync(new URL("../../web/src/utils/queryExamples.ts", import.meta.url), "utf8");
  const queries = [...source.matchAll(/\bquery:\s+"([^"\\]+)"/g)].map((match) => match[1]);
  expect(queries.length, "a query was read for every example").toBe([...source.matchAll(/\blabel: "/g)].length);
  return queries;
}

test("a wrong query is marked and explained, in English and in Polish", async ({ newDevice, adminState }) => {
  for (const [language, open, finding] of [
    ["en", "Query", "Line 1, column 10: There is no label typ. Did you mean type?"],
    ["pl", "Zapytanie", "Wiersz 1, kolumna 10: Nie ma etykiety typ. Czy chodziło Ci o type?"],
  ]) {
    const page = await newDevice({ storageState: adminState });
    await page.addInitScript((value) => localStorage.setItem("aleph.lang", value), language);
    await page.goto(`/repositories/${shared.id}/elements`);
    await page.getByRole("button", { name: open, exact: true }).click();
    await editor(page).fill(WRONG);
    await expect(page.getByText(finding)).toBeVisible();
    await expect(page.locator(".cm-lintRange-error")).toHaveText("typ");
  }
});

test("a query is listed, then drawn, and Back returns", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${shared.id}/elements`);
  await page.getByRole("button", { name: "Query", exact: true }).click();
  await editor(page).fill(HANDLERS);
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(found(page, 3)).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "shop.app.FastHandler" })).toBeVisible();

  await page.getByRole("link", { name: "Show in the graph" }).click();
  await expect(found(page, 3)).toBeVisible();
  await expect(editor(page)).toHaveText(HANDLERS);
  await expect(node(page, /^Handler /)).toBeVisible();
  await expect(node(page, /^FastHandler /)).toBeVisible();
  await expect(node(page, /: FastHandler to Handler\. Realization/)).toBeVisible();

  // What is inside an element is the graph of that scope; Back returns to the picture of the query.
  await node(page, /^Handler /).dblclick();
  await expect(page.getByRole("navigation", { name: "Scope" })).toContainText("Handler");
  await page.goBack();
  await expect(found(page, 3)).toBeVisible();
  await expect(node(page, /^SlowHandler /)).toBeVisible();

  await page.goBack();
  await expect(page.getByRole("row").filter({ hasText: "shop.app.FastHandler" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Show in the graph" })).toBeVisible();
});

test("what nothing calls is drawn as a picture of groups, not as one line", async ({ adminPage: page }) => {
  await page.goto(`/repositories/${shared.id}/graph${fragment(UNCALLED)}`);
  await expect(page.getByRole("region", { name: "What this picture leaves out" })).toContainText(
    "no such dependency was found",
  );
  const boxes = canvas(page).locator(".react-flow__node-element");
  await expect(boxes.first()).toBeVisible();
  const places = await boxes.evaluateAll((all) =>
    all.map((box) => {
      const { x, y } = box.getBoundingClientRect();
      return { x: Math.round(x), y: Math.round(y) };
    }),
  );
  expect(new Set(places.map((place) => place.x)).size, "columns").toBeGreaterThan(1);
  expect(new Set(places.map((place) => place.y)).size, "rows").toBeGreaterThan(1);

  // What holds others of the answer stands with them in a frame.
  await page.goto(`/repositories/${shared.id}/graph${fragment(NESTED)}`);
  await expect(node(page, /^Order class/)).toBeVisible();
  await expect(canvas(page).locator("[data-frame]").filter({ hasText: /^Order$/ })).toBeVisible();
});

for (const scheme of ["light", "dark"] as const) {
  test(`both pages with a query pass axe in the ${scheme} scheme`, async ({ newDevice, adminState, problems }) => {
    test.slow(); // four scans
    const page = await newDevice({ colorScheme: scheme, storageState: adminState });
    await page.goto(`/repositories/${shared.id}/elements${fragment(HANDLERS)}`);
    await expectScheme(page, scheme);
    await expect(found(page, 3)).toBeVisible();
    await expect(editor(page)).toHaveText(HANDLERS);
    await scan(page, "the element list with a query");

    await page.goto(`/repositories/${shared.id}/graph${fragment(NESTED)}`);
    await expect(node(page, /^Order class/)).toBeVisible();
    await expect(editor(page)).toHaveText(NESTED);
    await scan(page, "the graph with a query");

    problems.expectFailure(400, `/api/v1/revisions/${shared.currentRevision.id}/query/graph`);
    problems.expectFailure(400, `/api/v1/revisions/${shared.currentRevision.id}/query/elements`);
    for (const view of ["graph", "elements"]) {
      await page.goto(`/repositories/${shared.id}/${view}${fragment(WRONG)}`);
      await expect(page.getByText("The query has no answer")).toBeVisible();
      await expect(page.locator(".cm-lintRange-error")).toBeVisible();
      await scan(page, `the refused query on ${view}`);
    }
  });
}

test("every example the editor offers is a query the server finds nothing wrong with", async () => {
  const { token } = await admin();
  for (const query of examples()) {
    const { body } = await call("checkQuery", { token, body: { query }, expect: 200 });
    expect(body.diagnostics, query).toEqual([]);
  }
});
