// Axe over every page, dialog and menu, in both colour schemes: WCAG 2.0 and 2.1, levels A and AA. And that a name
// which is a link looks like one, which only a browser can say: the style sheet draws the line under it.
import { endpointsRepository, hubRepository, sharedRepository, tablesRepository } from "../contract/support.mjs";
import { accountMenu, closeDialog, dialog, expect, expectScheme, fillSignIn, findUser, newUser, rowAction, scan, test, unique } from "./helpers";

let shared: { id: number };
let shop: { id: number };
let tableless: { id: number };
let served: { id: number };

test.beforeAll(async () => {
  test.setTimeout(90_000);
  [shared, shop, tableless, served] = await Promise.all([
    sharedRepository(),
    tablesRepository(),
    hubRepository(),
    endpointsRepository(),
  ]);
});

for (const scheme of ["light", "dark"] as const) {
  test(`a name that is a link is marked as one in the ${scheme} scheme`, async ({ newDevice, adminState }) => {
    const page = await newDevice({ colorScheme: scheme, storageState: adminState });
    await page.goto(`/repositories/${shared.id}/elements`);
    await expectScheme(page, scheme);
    const name = page.getByRole("table", { name: "Elements" }).getByRole("link").first();
    // The words are a box of their own inside the link, which a line under the link does not reach by itself.
    const words = name.locator("bdi").first();
    await expect(words).toHaveCSS("text-decoration-line", "underline");
    const atRest = await words.evaluate((element) => getComputedStyle(element).textDecorationColor);
    await name.hover();
    await expect(words).not.toHaveCSS("text-decoration-color", atRest);

    await name.click();
    const element = await dialog(page, (await words.textContent()) ?? "");
    // The panel's title names the element it is about: it leads nowhere, and does not look as if it did.
    await expect(element.getByRole("heading").locator("bdi").first()).toHaveCSS("text-decoration-line", "none");
  });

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
    test.slow(); // eight scans
    const user = await newUser({ roles: ["ADMIN"] });
    const page = await newDevice({ colorScheme: scheme, storageState: adminState });
    const pages = [
      ["/", "Home"],
      ["/repositories", "Repositories"],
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

  test(`the page of the tables passes axe in the ${scheme} scheme`, async ({ newDevice, adminState }) => {
    test.slow(); // five scans
    const page = await newDevice({ colorScheme: scheme, storageState: adminState });

    await page.goto(`/repositories/${shop.id}/tables`);
    await expectScheme(page, scheme);
    const matrix = page.getByRole("table", { name: /^Who uses which table\./ });
    await expect(matrix).toBeVisible();
    await scan(page, "who uses the tables");

    // With a table chosen, the declarations of a file that may use it open, and the same as a table.
    await matrix.getByRole("link", { name: "users", exact: true }).click();
    const panel = page.getByRole("complementary", { name: "The chosen table" });
    await panel.getByRole("button", { name: "Declarations in Report.kt" }).click();
    await expect(panel.getByText("SQL()")).toBeVisible();
    await page.getByRole("button", { name: "The same as a table" }).click();
    await expect(page.getByRole("table", { name: "Tables and who uses them" })).toBeVisible();
    await scan(page, "a chosen table and the list");

    await matrix.getByRole("link", { name: "report", exact: true }).click();
    await expect(page.getByText("Only the tables that report uses.")).toBeVisible();
    await scan(page, "the tables of one package");

    await page.getByRole("radiogroup", { name: "Picture" }).getByText("How they relate", { exact: true }).click();
    await expect(page.getByRole("group", { name: /^Relations between tables\./ })).toBeVisible();
    await scan(page, "how the tables relate");

    await page.goto(`/repositories/${tableless.id}/tables`);
    await expect(page.getByText(/^No table was found in the code\./)).toBeVisible();
    await scan(page, "a repository without tables");
  });

  test(`the page of the endpoints passes axe in the ${scheme} scheme`, async ({ newDevice, adminState }) => {
    test.slow(); // three scans
    const page = await newDevice({ colorScheme: scheme, storageState: adminState });

    await page.goto(`/repositories/${served.id}/endpoints`);
    await expectScheme(page, scheme);
    // An endpoint with a possible way, and the same as a table.
    await page.getByRole("button", { name: "GET /orders/latest: can possibly read 2 tables", exact: true }).click();
    await expect(page.getByRole("list", { name: "The way from GET /orders/latest" })).toBeVisible();
    await page.getByRole("button", { name: "The same as a table" }).click();
    await expect(page.getByRole("table", { name: "Endpoints and the tables they lead to" })).toBeVisible();
    await scan(page, "the endpoints by path, one chosen");

    await page.getByRole("radiogroup", { name: "Picture" }).getByText("By table", { exact: true }).click();
    const matrix = page.getByRole("table", { name: /^Which endpoints lead to each table\./ });
    await matrix.getByRole("link", { name: "users", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Can be written by 1 endpoint" })).toBeVisible();
    await scan(page, "the endpoints by table, one chosen");

    // `hub` has no table, and no endpoint either.
    await page.goto(`/repositories/${tableless.id}/endpoints`);
    await expect(page.getByText(/^No endpoint was found in the code\./)).toBeVisible();
    await scan(page, "a repository without endpoints");
  });

  test(`the dialogs and menus pass axe in the ${scheme} scheme`, async ({ newDevice, adminState }) => {
    test.slow(); // seven scans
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

    // Only repositories.spec.ts adds repositories, so here only the refused folders are sure to stay as they are.
    await page.goto("/repositories");
    await page.getByRole("button", { name: "Add repository" }).click();
    const adding = await dialog(page, "Add repository");
    await expect(adding.getByRole("list", { name: "Folders that cannot be added" })).toBeVisible();
    await scan(page, "the folders to add");
    await page.keyboard.press("Escape");
    await expect(adding).toBeHidden();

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
