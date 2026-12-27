// The one synced language per account. Only throwaway accounts switch it: the stored language
// applies at every sign-in, and the other journeys read English.
import { accountMenu, expect, fillSignIn, newUser, signIn, test, unique } from "./helpers";

/** A translation key that reached the screen instead of its text. */
const RAW_KEY = /\b(appShell|auth|changelog|common|home|users)\.[a-z][a-zA-Z]+/;

test("a language switch persists across a reload and on another device", async ({ page, newDevice }) => {
  const user = await newUser();
  await signIn(page, user.email, user.password);
  const polishHome = { name: "Strona główna", exact: true };

  const saved = page.waitForResponse((r) => new URL(r.url()).pathname === `/api/v1/users/${user.id}/language`);
  await accountMenu(page).click();
  await page.getByRole("menuitem", { name: "Polski" }).click();
  expect((await saved).status()).toBe(204);
  await expect(page.getByRole("heading", polishHome)).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", polishHome)).toBeVisible();

  // A device that has never seen this account starts in English and switches at sign-in.
  const elsewhere = await newDevice();
  await signIn(elsewhere, user.email, user.password);
  await expect(elsewhere.getByRole("heading", polishHome)).toBeVisible();
});

test("every signed-in page reads in Polish", async ({ page }) => {
  const user = await newUser({ roles: ["ADMIN"], language: "pl" });
  await signIn(page, user.email, user.password);

  const pages = [
    ["/", "Strona główna"],
    ["/users", "Użytkownicy/czki"],
    ["/users/new", "Nowe konto"],
    [`/users/${user.id}/edit`, "Edytuj konto"],
    ["/change-password", "Zmiana hasła"],
    ["/changelog", "Historia zmian"],
    ["/no-such-page", "Nie znaleziono strony"],
  ];
  for (const [path, heading] of pages) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    await expect(page.locator("body")).not.toContainText(RAW_KEY);
  }
});

test("a browser set to Polish gets the sign-in page in Polish", async ({ newDevice, problems }) => {
  const page = await newDevice({ locale: "pl-PL" });
  problems.expectFailure(401, "/api/v1/login");

  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Zaloguj się" })).toBeVisible();
  await page.getByRole("textbox", { name: "E-mail" }).fill(`${unique()}@e2e.test`);
  await page.getByLabel("Hasło", { exact: true }).fill("not the password");
  await page.getByRole("button", { name: "Zaloguj się" }).click();

  await expect(page.getByRole("alert")).toHaveText("Nieprawidłowy e-mail lub hasło");
  await expect(page.locator("body")).not.toContainText(RAW_KEY);
});
