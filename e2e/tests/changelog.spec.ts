// What's new is remembered per device, and every test starts on a new one. The entry text asserted
// is the first release's, which stays in the list however many follow.
import { accountMenu, expect, newUser, signIn, test } from "./helpers";

test("the what's-new dot leads to the changelog and clears once it is read", async ({ page }) => {
  const user = await newUser();
  await signIn(page, user.email, user.password);
  const dot = page.getByTitle("What's new");
  await expect(dot).toBeVisible();

  await accountMenu(page).click();
  const entry = page.getByRole("menuitem", { name: /^Changelog/ });
  await expect(entry).toContainText("New");
  await entry.click();

  await expect(page.getByRole("heading", { name: "Changelog" })).toBeVisible();
  await expect(page.getByText("The first version of Aleph")).toBeVisible();
  await expect(page.getByText(/^v\d+\.\d+\.\d+$/).first()).toBeVisible();
  await expect(dot).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Changelog" })).toBeVisible();
  await expect(dot).toHaveCount(0);
});

test("the version stamp links to the changelog, which reads in the account's language", async ({ page }) => {
  const user = await newUser({ language: "pl" });
  await signIn(page, user.email, user.password);

  await page.getByTitle("Wersja aplikacji").click();

  await expect(page).toHaveURL(/\/changelog$/);
  await expect(page.getByRole("heading", { name: "Historia zmian" })).toBeVisible();
  await expect(page.getByText("Pierwsza wersja Aleph")).toBeVisible();
});
