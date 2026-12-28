/**
 * The journeys' fixtures and shared steps. Accounts are made through the API (contract/support.mjs),
 * because a journey that is not about creating one should not depend on the create form.
 */
import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type BrowserContextOptions, type Locator, type Page } from "@playwright/test";
import {
  admin,
  ADMIN_EMAIL,
  call,
  candidate,
  endedJob,
  newUser,
  repositoryAt,
  unique,
} from "../contract/support.mjs";
import { createWatch, type Watch } from "./watch";

export { expect, newUser, unique };

type StorageState = Exclude<BrowserContextOptions["storageState"], string | undefined>;

type Fixtures = {
  /** Fails the test on a console error or a CSP violation on any of its pages. */
  problems: Watch;
  /** A page in a browser of its own: another person, or the same one on another device. */
  newDevice: (options?: BrowserContextOptions) => Promise<Page>;
  /** A page already signed in as the seed administrator, who is only ever read with. */
  adminPage: Page;
};

export const test = base.extend<Fixtures, { adminState: StorageState }>({
  problems: [
    async ({}, use) => {
      const watch = createWatch();
      await use(watch);
      expect(watch.report(), "console errors and CSP violations").toEqual([]);
    },
    { auto: true },
  ],

  context: async ({ context, problems }, use) => {
    await problems.observe(context);
    await use(context);
  },

  newDevice: async ({ browser, baseURL, locale, problems }, use) => {
    const opened: (() => Promise<void>)[] = [];
    await use(async (options) => {
      const context = await browser.newContext({ baseURL, locale, ...options });
      opened.push(() => context.close());
      await problems.observe(context);
      return context.newPage();
    });
    for (const close of opened) await close();
  },

  // One sign-in per worker: a sign-in costs the server a password hash, and it answers one request
  // at a time.
  adminState: [
    async ({ browser }, use, workerInfo) => {
      const { baseURL, locale } = workerInfo.project.use;
      const context = await browser.newContext({ baseURL, locale });
      const page = await context.newPage();
      const password = process.env.ADMIN_INITIAL_PASSWORD;
      if (!password) throw new Error("ADMIN_INITIAL_PASSWORD is not set: run the journeys with `make test-e2e`");
      await signIn(page, ADMIN_EMAIL, password);
      const state = await context.storageState();
      await context.close();
      await use(state);
    },
    { scope: "worker" },
  ],

  adminPage: async ({ newDevice, adminState }, use) => {
    await use(await newDevice({ storageState: adminState }));
  },
});

/** The header's account menu button, which only a signed-in page has. In either language. */
export const accountMenu = (page: Page) => page.getByRole("button", { name: /(Account menu|Menu konta)$/ });

/** Fills and sends the sign-in form that is on screen. */
export async function fillSignIn(page: Page, email: string, password: string): Promise<void> {
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

export async function signIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/login");
  await fillSignIn(page, email, password);
  await expect(accountMenu(page)).toBeVisible();
}

/**
 * A dialog that has finished fading in. Playwright counts an element at opacity zero as visible, and
 * a click or a scan during the fade is unreliable.
 */
export async function dialog(page: Page, title: string): Promise<Locator> {
  const found = page.getByRole("dialog", { name: title, exact: true });
  await expect(found).toHaveCSS("opacity", "1");
  return found;
}

/** Shows the one-time password of an open dialog, which starts masked, and returns it. */
export async function revealPassword(open: Locator): Promise<string> {
  const shown = open.locator("code");
  await expect(shown).toHaveText(/^\*{10,}$/);
  await open.getByRole("button", { name: "Show password" }).click();
  await expect(shown).not.toHaveText(/^\*+$/);
  return (await shown.textContent()) ?? "";
}

/** The footer's Close, not the header's cross, which has the same name. */
export const closeDialog = (open: Locator) => open.getByRole("button", { name: "Close", exact: true }).last().click();

/** Opens the user list filtered to one name and returns that account's row. */
export async function findUser(page: Page, name: string): Promise<Locator> {
  await page.goto("/users");
  const filters = page.getByRole("button", { name: /^Filters/ });
  if ((await filters.getAttribute("aria-expanded")) !== "true") await filters.click();
  await page.getByRole("textbox", { name: "Name" }).fill(name);
  // The header row and the one account: until then the unfiltered list is still on screen.
  await expect(page.getByRole("row")).toHaveCount(2);
  const row = page.getByRole("row").filter({ hasText: name });
  await expect(row).toBeVisible();
  return row;
}

/** Picks an entry of an account's row menu by its accessible name. */
export async function rowAction(page: Page, name: string, action: string): Promise<void> {
  await page.getByRole("button", { name: `Operations for ${name}` }).click();
  await page.getByRole("menuitem", { name: action }).click();
}

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

/** Fails the test, without stopping it, on anything axe finds on the page as it is now. */
export async function scan(page: Page, what: string): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  const found = violations.flatMap((violation) =>
    violation.nodes.map((node) => `${violation.id} at ${node.target.join(" ")}: ${node.failureSummary}`),
  );
  expect.soft(found, what).toEqual([]);
}

/**
 * The repository of a fixture folder that one spec owns, registered anew through the API, once it has
 * its first revision. A run that was cut short, or a single spec run twice, may have left one.
 */
export async function freshRepository(
  location: string,
): Promise<{ id: number; name: string; currentRevision: { id: number } }> {
  const { token } = await admin();
  await candidate(location);
  const left = await repositoryAt(location);
  if (left) await call("deleteRepository", { token, params: { id: left.id }, expect: 204 });
  const { body } = await call("createRepository", { token, body: { name: `E2E ${location}`, location }, expect: 201 });
  const job = await endedJob(body.latestJob.id);
  expect(job.status, `the first index of ${location}`).toBe("SUCCEEDED");
  return (await call("getRepository", { token, params: { id: body.id }, expect: 200 })).body;
}

/** The app follows the system's colour scheme until the user picks one. */
export async function expectScheme(page: Page, scheme: string): Promise<void> {
  await expect(page.locator("html")).toHaveAttribute("data-mantine-color-scheme", scheme);
}
