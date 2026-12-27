// Axe over every page, dialog and menu, in both colour schemes: WCAG 2.0 and 2.1, levels A and AA.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { accountMenu, closeDialog, dialog, expect, fillSignIn, findUser, newUser, rowAction, test, unique } from "./helpers";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function scan(page: Page, what: string): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  const found = violations.flatMap((violation) =>
    violation.nodes.map((node) => `${violation.id} at ${node.target.join(" ")}: ${node.failureSummary}`),
  );
  expect.soft(found, what).toEqual([]);
}

/** The app follows the system's colour scheme until the user picks one. */
async function expectScheme(page: Page, scheme: string): Promise<void> {
  await expect(page.locator("html")).toHaveAttribute("data-mantine-color-scheme", scheme);
}

for (const scheme of ["light", "dark"] as const) {
  test(`the sign-in page passes axe in the ${scheme} scheme`, async ({ newDevice, problems }) => {
    const page = await newDevice({ colorScheme: scheme });
    await page.goto("/login");
    await expectScheme(page, scheme);
    await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
    await scan(page, "the empty form");

    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByText("Password is required")).toBeVisible();
    await scan(page, "the form with field errors");

    problems.expectFailure(401, "/api/v1/login");
    await fillSignIn(page, `${unique()}@e2e.test`, "not the password");
    await expect(page.getByText("Invalid email or password")).toBeVisible();
    await scan(page, "the refused sign-in");
  });

  test(`the signed-in pages pass axe in the ${scheme} scheme`, async ({ newDevice, adminState }) => {
    test.slow(); // seven scans
    const user = await newUser({ roles: ["ADMIN"] });
    const page = await newDevice({ colorScheme: scheme, storageState: adminState });
    const pages = [
      ["/", "Home"],
      ["/users/new", "New user"],
      [`/users/${user.id}/edit`, "Edit user"],
      ["/change-password", "Change password"],
      ["/changelog", "Changelog"],
      ["/no-such-page", "Page not found"],
    ];
    for (const [path, heading] of pages) {
      await page.goto(path);
      await expectScheme(page, scheme);
      await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
      if (path.endsWith("/edit")) await expect(page.getByRole("textbox", { name: "Name" })).toHaveValue(user.name);
      await scan(page, heading);
    }

    await findUser(page, user.name);
    await scan(page, "the user list with a filter");
  });

  test(`the dialogs and menus pass axe in the ${scheme} scheme`, async ({ newDevice, adminState }) => {
    test.slow(); // six scans
    const user = await newUser();
    const page = await newDevice({ colorScheme: scheme, storageState: adminState });

    await page.goto("/users/new");
    await page.getByRole("textbox", { name: "Name" }).fill(`Scanned ${unique()}`);
    await page.getByRole("textbox", { name: "Email" }).fill(`${unique()}@e2e.test`);
    await page.getByRole("button", { name: "Create" }).click();
    const created = await dialog(page, "User created");
    await scan(page, "the one-time password dialog");
    await closeDialog(created);

    await findUser(page, user.name);
    await page.getByRole("button", { name: `Operations for ${user.name}` }).click();
    await expect(page.getByRole("menu")).toHaveCSS("opacity", "1");
    await scan(page, "the row menu");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);

    for (const [action, title] of [
      [`Delete ${user.name}`, "Delete user?"],
      [`Reset password for ${user.name}`, "Reset password?"],
    ]) {
      await rowAction(page, user.name, action);
      const open = await dialog(page, title);
      await scan(page, title);
      await open.getByRole("button", { name: "Cancel" }).click();
      await expect(open).toBeHidden();
    }

    await accountMenu(page).click();
    await expect(page.getByRole("menu")).toHaveCSS("opacity", "1");
    await scan(page, "the account menu");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);

    await page.keyboard.press("Control+k");
    await expect(page.getByRole("dialog").getByRole("button", { name: "Home" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCSS("opacity", "1");
    await scan(page, "the command palette");
  });
}
