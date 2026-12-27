import { accountMenu, expect, fillSignIn, newUser, signIn, test } from "./helpers";

test("a wrong password is refused and the right one signs in", async ({ page, problems }) => {
  const user = await newUser();
  problems.expectFailure(401, "/api/v1/login");

  await page.goto("/login");
  await fillSignIn(page, user.email, "not the password");
  await expect(page.getByRole("alert")).toHaveText("Invalid email or password");
  await expect(page).toHaveURL(/\/login$/);

  await fillSignIn(page, user.email, user.password);
  await expect(page.getByRole("heading", { name: "Home", exact: true })).toBeVisible();
  await expect(accountMenu(page)).toBeVisible();
});

test("a protected page sends a visitor to sign-in and back again", async ({ page }) => {
  const user = await newUser();

  await page.goto("/change-password?from=bookmark#form");
  await expect(page).toHaveURL(/\/login$/);
  await fillSignIn(page, user.email, user.password);

  await expect(page.getByRole("heading", { name: "Change password" })).toBeVisible();
  await expect(page).toHaveURL(/\/change-password\?from=bookmark#form$/);
});

test("signing out ends the session in the browser and on the server", async ({ page, request }) => {
  const user = await newUser();
  const signedIn = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/v1/login");
  await signIn(page, user.email, user.password);
  const { token } = await (await signedIn).json();

  await accountMenu(page).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("alert")).toHaveText("You've been signed out.");

  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  const answer = await request.get(`/api/v1/users/${user.id}`, { headers: { Authorization: `Bearer ${token}` } });
  expect(answer.status()).toBe(401);
});

test("changing your own password signs out every device and retires the old one", async ({
  page,
  newDevice,
  problems,
}) => {
  const user = await newUser();
  const password = `${user.password}-changed`;
  const otherDevice = await newDevice();
  await signIn(otherDevice, user.email, user.password);
  await signIn(page, user.email, user.password);

  await accountMenu(page).click();
  await page.getByRole("menuitem", { name: "Change password" }).click();
  const current = page.getByLabel(/^Current password/);
  const fresh = page.getByLabel(/^New password/);
  const confirm = page.getByLabel(/^Confirm new password/);
  const save = page.getByRole("button", { name: "Save" });

  await current.fill(user.password);
  await fresh.fill(password);
  await confirm.fill(`${password}x`);
  await save.click();
  await expect(page.getByText("Passwords do not match")).toBeVisible();

  problems.expectFailure(403, `/api/v1/users/${user.id}/password`);
  await current.fill("not the password");
  await confirm.fill(password);
  await save.click();
  await expect(page.getByText("The current password is incorrect.")).toBeVisible();

  await current.fill(user.password);
  await save.click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText("Password changed. Sign in again on each device.")).toBeVisible();

  // The other device learns at its next request that its session is over.
  problems.expectFailure(401, `/api/v1/users/${user.id}`);
  await otherDevice.reload();
  await expect(otherDevice).toHaveURL(/\/login$/);

  problems.expectFailure(401, "/api/v1/login");
  await fillSignIn(page, user.email, user.password);
  await expect(page.getByText("Invalid email or password")).toBeVisible();
  await fillSignIn(page, user.email, password);
  await expect(accountMenu(page)).toBeVisible();
});
