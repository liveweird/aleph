// Account management, by throwaway accounts on both sides wherever something changes.
import {
  accountMenu,
  closeDialog,
  dialog,
  expect,
  fillSignIn,
  findUser,
  newUser,
  revealPassword,
  rowAction,
  signIn,
  test,
  unique,
} from "./helpers";

test("an administrator creates an account and sees its password once", async ({ adminPage: page, newDevice }) => {
  const name = `Created ${unique()}`;
  const email = `${unique()}@e2e.test`;

  await page.goto("/");
  await page.getByRole("link", { name: "Users", exact: true }).click();
  await page.getByRole("link", { name: "New user" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill(name);
  await page.getByRole("textbox", { name: "Email" }).fill(email.toUpperCase());
  await page.getByRole("button", { name: "Create" }).click();

  const created = await dialog(page, "User created");
  await expect(created).toContainText(email);
  const password = await revealPassword(created);
  // Only the button closes it, so the password cannot be lost by accident.
  await page.keyboard.press("Escape");
  await expect(created).toBeVisible();
  await closeDialog(created);

  await expect(page).toHaveURL(/\/users$/);
  await expect(created).toBeHidden();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Users" })).toBeVisible();
  await expect(page.getByText(password)).toHaveCount(0);

  const theirs = await newDevice();
  await signIn(theirs, email, password);
  await expect(theirs.getByRole("heading", { name: "Home", exact: true })).toBeVisible();
});

test("an administrator renames an account and makes it an administrator", async ({
  adminPage: page,
  newDevice,
  problems,
}) => {
  const user = await newUser();
  const name = `Renamed ${unique()}`;
  const theirs = await newDevice();
  await signIn(theirs, user.email, user.password);

  await findUser(page, user.name);
  await rowAction(page, user.name, `Edit ${user.name}`);
  await expect(page.getByRole("heading", { name: "Edit user" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Name" })).toHaveValue(user.name);
  await page.getByRole("textbox", { name: "Name" }).fill(name);
  await page.getByRole("checkbox", { name: "Administrator" }).check();
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByText("User updated")).toBeVisible();
  await expect(page).toHaveURL(/\/users$/);
  await expect(await findUser(page, name)).toContainText("Admin");

  // A role change ends the person's sessions; the next one carries the new role.
  problems.expectFailure(401, `/api/v1/users/${user.id}`);
  await theirs.reload();
  await expect(theirs).toHaveURL(/\/login$/);
  await fillSignIn(theirs, user.email, user.password);
  await expect(theirs.getByRole("group", { name: "Administration" })).toBeVisible();
});

test("a name with a character that cannot be seen is refused on the form", async ({ adminPage: page }) => {
  await page.goto("/users/new");
  const name = page.getByRole("textbox", { name: "Name" });
  await name.fill("Ali\u200bce");
  await page.getByRole("textbox", { name: "Email" }).fill(`${unique()}@e2e.test`);
  // Refused before anything is sent: a request would be answered 400, which the watch would report.
  await page.getByRole("button", { name: "Create" }).click();
  await expect(name).toHaveAccessibleDescription("Name must not hold characters that cannot be seen or that reorder text");
  await name.fill("\u200d");
  await expect(name).toHaveValue("\u200d");
  await page.getByRole("button", { name: "Create" }).click();
  await expect(name).toHaveAccessibleDescription("Name needs at least one visible character");
  await expect(page).toHaveURL(/\/users\/new$/);
});

test("an email that another account uses is refused on create and on edit", async ({
  adminPage: page,
  problems,
}) => {
  const taken = await newUser();
  const other = await newUser();
  const refusal = page.getByText("This email is already used by another account.");

  problems.expectFailure(409, "/api/v1/users");
  await page.goto("/users/new");
  await page.getByRole("textbox", { name: "Name" }).fill(`Twin ${unique()}`);
  await page.getByRole("textbox", { name: "Email" }).fill(taken.email.toUpperCase());
  await page.getByRole("button", { name: "Create" }).click();
  await expect(refusal).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/users\/new$/);

  problems.expectFailure(409, `/api/v1/users/${other.id}`);
  await page.goto(`/users/${other.id}/edit`);
  await expect(page.getByRole("textbox", { name: "Email" })).toHaveValue(other.email);
  await page.getByRole("textbox", { name: "Email" }).fill(taken.email);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(refusal).toBeVisible();
  await expect(await findUser(page, other.name)).toContainText(other.email);
});

test("an administrator resets a password, which signs the person out", async ({
  adminPage: page,
  newDevice,
  problems,
}) => {
  const user = await newUser();
  const theirs = await newDevice();
  await signIn(theirs, user.email, user.password);

  await findUser(page, user.name);
  await rowAction(page, user.name, `Reset password for ${user.name}`);
  const confirm = await dialog(page, "Reset password?");
  await expect(confirm).toContainText(user.name);
  await confirm.getByRole("button", { name: "Reset" }).click();
  const done = await dialog(page, "Password reset");
  const password = await revealPassword(done);
  await closeDialog(done);
  await expect(done).toBeHidden();

  problems.expectFailure(401, `/api/v1/users/${user.id}`);
  await theirs.reload();
  await expect(theirs).toHaveURL(/\/login$/);

  problems.expectFailure(401, "/api/v1/login");
  await fillSignIn(theirs, user.email, user.password);
  await expect(theirs.getByText("Invalid email or password")).toBeVisible();
  await fillSignIn(theirs, user.email, password);
  await expect(accountMenu(theirs)).toBeVisible();
});

test("an administrator deletes an account, which can then no longer sign in", async ({
  adminPage: page,
  newDevice,
  problems,
}) => {
  const user = await newUser();
  const theirs = await newDevice();
  await signIn(theirs, user.email, user.password);

  await findUser(page, user.name);
  await rowAction(page, user.name, `Delete ${user.name}`);
  const confirm = await dialog(page, "Delete user?");
  await expect(confirm).toContainText(user.email);
  await confirm.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("User deleted")).toBeVisible();
  await expect(page.getByText("No users")).toBeVisible();

  problems.expectFailure(401, `/api/v1/users/${user.id}`);
  await theirs.reload();
  await expect(theirs).toHaveURL(/\/login$/);
  problems.expectFailure(401, "/api/v1/login");
  await fillSignIn(theirs, user.email, user.password);
  await expect(theirs.getByText("Invalid email or password")).toBeVisible();
});

test("an administrator cannot delete or reset their own account from the list", async ({ page }) => {
  const self = await newUser({ roles: ["ADMIN"] });
  await signIn(page, self.email, self.password);

  await expect(await findUser(page, self.name)).toContainText("You");
  await page.getByRole("button", { name: `Operations for ${self.name}` }).click();

  await expect(page.getByRole("menuitem", { name: `Edit ${self.name}` })).toBeVisible();
  await expect(page.getByText("You cannot delete your own account.")).toBeVisible();
  await expect(page.getByRole("menuitem")).toHaveCount(1);
});

test("a regular user sees no Administration and cannot open the user pages", async ({ page }) => {
  const user = await newUser();
  await signIn(page, user.email, user.password);
  const home = page.getByRole("heading", { name: "Home", exact: true });

  await expect(home).toBeVisible();
  await expect(page.getByRole("group", { name: "Workspace" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Administration" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Users" })).toHaveCount(0);

  // The pages send them home without asking the server for anything it would refuse.
  for (const path of ["/users", "/users/new", `/users/${user.id}/edit`]) {
    await page.goto(path);
    await expect(page).toHaveURL(/:\d+\/$/);
    await expect(home).toBeVisible();
  }
});
