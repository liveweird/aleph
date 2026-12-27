import { expect, newUser, signIn, test } from "./helpers";

test("the command palette jumps to pages by shortcut and by the header button", async ({ adminPage: page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Home", exact: true })).toBeVisible();
  const search = page.getByPlaceholder("Jump to a page…");
  const palette = page.getByRole("dialog");

  await page.keyboard.press("Control+k");
  await search.fill("Users");
  await expect(palette.getByRole("button", { name: "Users" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Users" })).toBeVisible();
  await expect(search).toBeHidden();

  await page.getByRole("button", { name: /Jump to a page/ }).click();
  await search.fill("no page is called this");
  await expect(palette.getByText("Nothing found")).toBeVisible();
  await search.fill("Changelog");
  await palette.getByRole("button", { name: "Changelog" }).click();
  await expect(page.getByRole("heading", { name: "Changelog" })).toBeVisible();
});

test("a regular user's palette offers no administration page", async ({ page }) => {
  const user = await newUser();
  await signIn(page, user.email, user.password);

  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog");

  for (const name of ["Home", "Change password", "Changelog"]) {
    await expect(palette.getByRole("button", { name })).toBeVisible();
  }
  await expect(palette.getByRole("button", { name: "Users" })).toHaveCount(0);
});
