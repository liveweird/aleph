// The repositories: what the worker found in the folder of fixtures (../fixtures/repos.sh), added,
// renamed and removed. A folder can be added only once at a time and these journeys need the list to
// themselves, so they run once every other spec has ended (playwright.config.ts), one after another,
// and each leaves no repository behind.
import { admin, call } from "../contract/support.mjs";
import { dialog, expect, expectScheme, freshRepository, newUser, rowAction, scan, signIn, test as base, unique } from "./helpers";

/** Set up first and so taken down last: a page still open would ask for a repository that is gone. */
const test = base.extend<{ cleared: void }>({
  cleared: [
    async ({}, use) => {
      await use();
      await removeAll();
    },
    { auto: true },
  ],
});

test.describe.configure({ mode: "default" });

/** What the worker finds and may be added, in the order the list has them. */
const FIT = ["bare.git", "empty", "endpoints", "group/nested", "habits", "hub", "journey", "large", "maven", "mixed", "plain", "redrawn", "scratch", "shared", "tables", "with space"];
const REFUSED = 6;

async function removeAll(): Promise<void> {
  const { token } = await admin();
  const { body } = await call("listRepositories", { token, query: { pageSize: 100 }, expect: 200 });
  for (const { id } of body.items) await call("deleteRepository", { token, params: { id }, expect: 204 });
}

/** Adds a repository through the API, for a journey that is not about adding one. */
async function register(location: string, name = `Repo ${unique()}`): Promise<{ id: number; name: string }> {
  const { token } = await admin();
  const { body } = await call("createRepository", { token, body: { name, location }, expect: 201 });
  return body;
}

test.beforeAll(async () => {
  test.setTimeout(90_000);
  const { token } = await admin();
  // The worker looks at its start, then every minute.
  await expect
    .poll(async () => (await call("listRepositoryCandidates", { token, expect: 200 })).body.items.length, { timeout: 70_000 })
    .toBe(FIT.length + REFUSED);
  // A run that was cut short may have left some.
  await removeAll();
});

test("a regular user's first visit says whom to ask, and offers nothing to change", async ({ newDevice }) => {
  const user = await newUser();
  const page = await newDevice();
  await signIn(page, user.email, user.password);
  await expect(page.getByRole("main").getByRole("link", { name: "Add repositories" })).toHaveCount(0);

  await page.getByRole("link", { name: "Repositories", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Repositories", exact: true })).toBeVisible();
  await expect(page.getByText("No repository has been added yet. Ask an administrator to add one.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add repository" })).toHaveCount(0);

  await page.goto("/");
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog").getByRole("button", { name: "Repositories" }).click();
  await expect(page).toHaveURL(/\/repositories$/);
});

test("an administrator's first visit leads from Home to the folders, each refused one with its reason", async ({
  adminPage: page,
}) => {
  await page.goto("/");
  await page.getByRole("main").getByRole("link", { name: "Add repositories" }).click();
  await expect(page.getByText("Use Add repository to choose one of the folders found.")).toBeVisible();

  const add = page.getByRole("button", { name: "Add repository" });
  await add.click();
  const open = await dialog(page, "Add repository");
  await expect(open.getByRole("radio")).toHaveCount(FIT.length);
  for (const [index, location] of FIT.entries()) {
    await expect(open.getByRole("radio").nth(index)).toHaveAccessibleName(location);
  }

  const refused = open.getByRole("list", { name: "Folders that cannot be added" }).getByRole("listitem");
  await expect(refused).toHaveCount(REFUSED);
  for (const [location, reason] of [
    ["borrowing", "borrows its data from another repository"],
    ["gpj\\u202e", "hidden or text-direction characters"],
    ["linked-dir", "It is a link"],
    ["locked", "Part of it cannot be read"],
    ["worktree", "a file that points elsewhere"],
  ]) {
    await expect(refused.filter({ hasText: location })).toContainText(reason);
  }

  await open.getByRole("button", { name: "Add", exact: true }).click();
  await expect(open.getByText("Choose a folder")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(open).toBeHidden();
  await expect(add).toBeFocused();
});

test("an administrator adds a repository, and everyone can read it", async ({ adminPage: page, newDevice }) => {
  const name = `Added ${unique()}`;
  await page.goto("/repositories");
  await page.getByRole("button", { name: "Add repository" }).click();
  const open = await dialog(page, "Add repository");
  await open.getByRole("radio", { name: "group/nested" }).check();
  await open.getByRole("textbox", { name: "Name" }).fill(`  ${name}  `);
  await open.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Repository added")).toBeVisible();
  await expect(open).toBeHidden();
  await expect(page.getByRole("row").filter({ hasText: name })).toContainText("group/nested");

  // The folder is now listed as added, and is not to be chosen again.
  await page.getByRole("button", { name: "Add repository" }).click();
  const again = await dialog(page, "Add repository");
  await expect(again.getByRole("list", { name: "Already added" }).getByRole("listitem")).toHaveText(["group/nested"]);
  await expect(again.getByRole("radio")).toHaveCount(FIT.length - 1);
  await expect(again.getByRole("radio", { name: "group/nested" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(again).toBeHidden();

  const user = await newUser();
  const theirs = await newDevice();
  await signIn(theirs, user.email, user.password);
  await theirs.goto("/repositories");
  await expect(theirs.getByRole("button", { name: `Operations for ${name}` })).toHaveCount(0);
  await theirs.getByRole("link", { name, exact: true }).click();
  await expect(theirs.getByRole("heading", { name, exact: true })).toBeVisible();
  await expect(theirs.getByRole("definition").first()).toHaveText("group/nested");
  await expect(theirs.getByRole("button", { name: "Source links" })).toHaveCount(0);
  await expect(theirs.getByRole("link", { name: "Repositories", exact: true })).toHaveAttribute("aria-current", "page");
});

test("a name or a folder that is already used is refused on its field", async ({ adminPage: page, problems }) => {
  const taken = await register("bare.git");
  await page.goto("/repositories");
  await page.getByRole("button", { name: "Add repository" }).click();
  const open = await dialog(page, "Add repository");
  const name = open.getByRole("textbox", { name: "Name" });
  const folders = open.getByRole("radiogroup", { name: "Folders that can be added" });

  // Refused before anything is sent: a request would be answered 400, which the watch would report.
  await open.getByRole("radio", { name: "with space" }).check();
  await name.fill("Sh\u200bop");
  await open.getByRole("button", { name: "Add", exact: true }).click();
  await expect(name).toHaveAccessibleDescription("Name must not hold characters that cannot be seen or that reorder text");

  problems.expectFailure(409, "/api/v1/repositories");
  await name.fill(taken.name);
  await open.getByRole("button", { name: "Add", exact: true }).click();
  await expect(name).toHaveAccessibleDescription("Another repository has this name.");

  // Someone else adds the folder while the dialog still offers it.
  await open.getByRole("radio", { name: "plain" }).check();
  await name.fill(`Other ${unique()}`);
  await register("plain");
  await open.getByRole("button", { name: "Add", exact: true }).click();
  await expect(folders).toHaveAccessibleDescription("This folder has already been added.");
  await expect(open.getByRole("radio", { name: "plain" })).toHaveCount(0);
  await expect(open.getByRole("list", { name: "Already added" })).toContainText("plain");
});

test("once every folder that can be added is added, the dialog says so", async ({ adminPage: page }) => {
  for (const location of FIT) await register(location);
  await page.goto("/repositories");
  await page.getByRole("button", { name: "Add repository" }).click();
  const open = await dialog(page, "Add repository");

  await expect(open.getByText("Every folder that can be added has been added.")).toBeVisible();
  await expect(open.getByRole("list", { name: "Already added" }).getByRole("listitem")).toHaveText(FIT);
  await expect(open.getByRole("list", { name: "Folders that cannot be added" }).getByRole("listitem")).toHaveCount(REFUSED);
  await expect(open.getByRole("radio")).toHaveCount(0);
  await expect(open.getByRole("button", { name: "Add", exact: true })).toHaveCount(0);
});

test("an administrator renames a repository by keyboard", async ({ adminPage: page, problems }) => {
  const other = await register("plain");
  const repository = await register("with space");
  const name = `Renamed ${unique()}`;
  await page.goto("/repositories");

  await page.getByRole("button", { name: `Operations for ${repository.name}` }).press("Enter");
  await expect(page.getByRole("menuitem", { name: `Rename ${repository.name}` })).toBeFocused();
  await page.keyboard.press("Enter");
  const open = await dialog(page, "Rename repository");
  const field = open.getByRole("textbox", { name: "Name" });
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(repository.name);

  problems.expectFailure(409, `/api/v1/repositories/${repository.id}`);
  await field.fill(other.name);
  await field.press("Enter");
  await expect(field).toHaveAccessibleDescription("Another repository has this name.");

  await field.fill(name);
  await field.press("Enter");
  await expect(page.getByText("Repository renamed")).toBeVisible();
  await expect(open).toBeHidden();
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: repository.name, exact: true })).toHaveCount(0);
});

test("an administrator removes a repository, whose page then says it is gone", async ({ adminPage: page, problems }) => {
  const repository = await register("plain");
  await page.goto("/repositories");
  await rowAction(page, repository.name, `Remove ${repository.name}`);
  const open = await dialog(page, "Remove repository?");
  await expect(open).toContainText("Its folder and the files in it stay as they are.");
  await open.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Repository removed")).toBeVisible();
  await expect(page.getByRole("link", { name: repository.name })).toHaveCount(0);

  problems.expectFailure(404, `/api/v1/repositories/${repository.id}`);
  await page.goto(`/repositories/${repository.id}`);
  await expect(page.getByText("This repository no longer exists.")).toBeVisible();
  await page.getByRole("link", { name: "Back to repositories" }).click();

  // The folder is free again.
  await register("plain", repository.name);
});

test("a repository that someone else removed is reported as gone", async ({ adminPage: page, problems }) => {
  const repository = await register("bare.git");
  await page.goto("/repositories");
  await rowAction(page, repository.name, `Rename ${repository.name}`);
  const open = await dialog(page, "Rename repository");
  await removeAll();

  problems.expectFailure(404, `/api/v1/repositories/${repository.id}`);
  await open.getByRole("button", { name: "Save" }).click();
  await expect(open.getByText("This repository no longer exists.")).toBeVisible();
  await open.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("link", { name: repository.name })).toHaveCount(0);
});

test("a repository whose first index failed says so where its code would be listed", async ({ adminPage: page }) => {
  // Nothing is committed in it, so it never gets a revision.
  const repository = await register("empty");
  await page.goto("/repositories");
  await expect(page.getByRole("row").filter({ hasText: repository.name })).toContainText("Failed");

  await page.goto(`/repositories/${repository.id}/elements`);
  const pages = page.getByRole("navigation", { name: "Repository pages" });
  await expect(pages.getByRole("link", { name: "Elements" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("The last index failed")).toBeVisible();
  await expect(page.getByText("There are no results to show yet.")).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  await scan(page, "the elements of a repository without results");

  await pages.getByRole("link", { name: "Files" }).click();
  await expect(page).toHaveURL(new RegExp(`/repositories/${repository.id}/files$`));
  await expect(page.getByText("The last index failed")).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  await scan(page, "the files of a repository without results");
});

test("an administrator says where a repository's source is shown, and switches the links off", async ({
  adminPage: page,
  problems,
}) => {
  const repository = await freshRepository("plain");
  const { token } = await admin();
  const { body } = await call("getRepository", { token, params: { id: repository.id }, expect: 200 });
  const commit: string = body.currentRevision.commit.id;
  const detected = "https://github.com/made-up-org/plain";
  const other = "https://git.example.test/team/plain";
  // The addresses are read and never followed: the host is not asked for anything.
  const commitLink = page.getByRole("link", { name: new RegExp(`^Open commit ${commit.slice(0, 10)} in `) });
  const fact = page.locator("dl > div").filter({ has: page.getByRole("term").filter({ hasText: /^Source links$/ }) });

  await page.goto(`/repositories/${repository.id}`);
  await expect(fact).toContainText(`${detected}GitHub, detected from the origin remote`);
  await expect(commitLink).toHaveAttribute("href", `${detected}/commit/${commit}`);
  // The remote carries a user name and a secret, of which nothing is kept.
  await expect(page.getByRole("main")).not.toContainText("made-up-s3cr3t");

  const trigger = page.getByRole("button", { name: "Source links" });
  await trigger.click();
  const open = await dialog(page, "Source links");
  await expect(open).toContainText(detected);
  await open.getByRole("radio", { name: "To another address" }).check();
  const address = open.getByRole("textbox", { name: "Address" });
  await expect(address).toHaveValue(detected);
  await expect(address).toHaveAccessibleDescription(/Links will lead to github\.com/);

  problems.expectFailure(400, `/api/v1/repositories/${repository.id}/source-control`);
  await address.fill("https://made-up-user:made-up-s3cr3t@git.example.test/team/plain");
  await open.getByRole("button", { name: "Save" }).click();
  await expect(address).toHaveAccessibleDescription(/This address cannot be used\./);

  await address.fill(other);
  await expect(address).toHaveAccessibleDescription(/Links will lead to git\.example\.test/);
  await open.getByRole("combobox", { name: "Kind of hosting" }).click();
  await page.getByRole("option", { name: "GitLab" }).click();
  await open.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Source links saved")).toBeVisible();
  await expect(open).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(fact).toContainText(`${other}GitLab, set by an administrator`);
  await expect(commitLink).toHaveAttribute("href", `${other}/-/commit/${commit}`);
  await expect(commitLink).toHaveAccessibleName(`Open commit ${commit.slice(0, 10)} in git.example.test/team/plain`);

  // From the list, by the row's menu.
  await page.goto("/repositories");
  await rowAction(page, repository.name, `Source links of ${repository.name}`);
  const again = await dialog(page, "Source links");
  await again.getByRole("radio", { name: "Nowhere: show no links" }).check();
  await again.getByRole("button", { name: "Save" }).click();
  await expect(again).toBeHidden();
  await page.getByRole("link", { name: repository.name, exact: true }).click();
  await expect(fact).toContainText("Switched off");
  await expect(page.getByText(commit.slice(0, 10))).toBeVisible();
  await expect(commitLink).toHaveCount(0);

  await trigger.click();
  const back = await dialog(page, "Source links");
  await back.getByRole("radio", { name: "To the detected address" }).check();
  await back.getByRole("button", { name: "Save" }).click();
  await expect(back).toBeHidden();
  await expect(commitLink).toHaveAttribute("href", `${detected}/commit/${commit}`);
});

for (const scheme of ["light", "dark"] as const) {
  test(`the repository pages pass axe in the ${scheme} scheme`, async ({ newDevice, adminState }) => {
    test.slow(); // eight scans
    const repository = await register("group/nested");
    const page = await newDevice({ colorScheme: scheme, storageState: adminState });
    await page.goto("/repositories");
    await expectScheme(page, scheme);
    await expect(page.getByRole("link", { name: repository.name })).toBeVisible();
    await scan(page, "the list");

    await page.getByRole("button", { name: `Operations for ${repository.name}` }).click();
    await expect(page.getByRole("menu")).toHaveCSS("opacity", "1");
    await scan(page, "the row menu");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);

    for (const [action, title] of [
      [`Rename ${repository.name}`, "Rename repository"],
      [`Remove ${repository.name}`, "Remove repository?"],
    ]) {
      await rowAction(page, repository.name, action);
      const open = await dialog(page, title);
      await scan(page, title);
      await open.getByRole("button", { name: "Cancel" }).click();
      await expect(open).toBeHidden();
    }

    await page.getByRole("button", { name: "Add repository" }).click();
    const adding = await dialog(page, "Add repository");
    await expect(adding.getByRole("list", { name: "Already added" })).toBeVisible();
    await scan(page, "the folders, one of them added");
    await page.keyboard.press("Escape");
    await expect(adding).toBeHidden();

    await page.getByRole("link", { name: repository.name }).click();
    await expect(page.getByRole("heading", { name: repository.name })).toBeVisible();
    await scan(page, "the repository page");

    await page.getByRole("button", { name: "Source links" }).click();
    const source = await dialog(page, "Source links");
    await scan(page, "the source links");
    await source.getByRole("radio", { name: "To another address" }).check();
    await expect(source.getByRole("textbox", { name: "Address" })).toBeVisible();
    await scan(page, "another address for the source links");
    await source.getByRole("button", { name: "Cancel" }).click();
    await expect(source).toBeHidden();
  });
}
