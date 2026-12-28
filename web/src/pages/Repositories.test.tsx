import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from "vitest";
import userEvent from "@testing-library/user-event";
import { notifications } from "@mantine/notifications";
import {
  REPOSITORY_LOCATION_TAKEN,
  REPOSITORY_NAME_TAKEN,
  REPOSITORY_NOT_A_CANDIDATE,
  type RepositoryCandidate,
  type RepositoryResponse,
} from "../api/repositories";
import { currentRevision, indexJob, openJob, repositoryResponse, sourceControl } from "../test/fixtures";
import { jsonResponse, mockFetch, type MockRoute } from "../test/http";
import { act, renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsAdmin, signInAsUser } from "../test/session";
import Repositories from "./Repositories";

const SHOP = repositoryResponse();
const fit = (location: string): RepositoryCandidate => ({ location, status: "OK", isRegistered: false });
const unfit = (location: string, refusal: RepositoryCandidate["refusal"]): RepositoryCandidate => ({ location, status: "REFUSED", refusal, isRegistered: false });
const added = (location: string): RepositoryCandidate => ({ ...fit(location), isRegistered: true });

const pageOf = (items: RepositoryResponse[], total = items.length) => jsonResponse(200, { items, page: 1, pageSize: 20, total });
const list = (respond: (url: string) => Response): MockRoute => ({ match: "/api/v1/repositories", respond });
const found = (respond: () => RepositoryCandidate[], truncated = false): MockRoute => ({
  match: "/api/v1/repository-candidates",
  respond: () => jsonResponse(200, { items: respond(), truncated }),
});
const add = (respond: () => Response): MockRoute => ({ method: "POST", match: "/api/v1/repositories", respond });
const rename = (respond: () => Response): MockRoute => ({ method: "PUT", match: "/api/v1/repositories/3", respond });
const remove = (respond: () => Response): MockRoute => ({ method: "DELETE", match: "/api/v1/repositories/3", respond });
const problem = (status: number, type?: string) => () => jsonResponse(status, { title: "Refused", type });

function stubApi(...routes: MockRoute[]) {
  const api = mockFetch(routes);
  vi.stubGlobal("fetch", api);
  return api;
}

type Api = ReturnType<typeof stubApi>;
const listUrls = (api: Api) => api.mock.calls.map(([url]) => url).filter((url) => url.startsWith("/api/v1/repositories?"));
const sent = (api: Api, method: string) => api.mock.calls.filter(([, init]) => init?.method === method).map(([, init]) => init?.body);
const asked = (api: Api) => api.mock.calls.filter(([url]) => url === "/api/v1/repository-candidates").length;

const renderPage = () => renderWithProviders(<Repositories />, { route: "/repositories" });

async function openAdd() {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Add repository" }));
  const dialog = await screen.findByRole("dialog", { name: "Add repository" });
  return { user, dialog };
}

const nameField = (dialog: HTMLElement) => within(dialog).getByRole("textbox", { name: "Name" });
const folders = (dialog: HTMLElement) => within(dialog).getByRole("radiogroup", { name: "Folders that can be added" });

/** Chooses a folder, names it and sends the form. */
async function register(location: string | RegExp, name: string) {
  const { user, dialog } = await openAdd();
  await user.click(await within(dialog).findByRole("radio", { name: location }));
  await user.type(nameField(dialog), name);
  await user.click(within(dialog).getByRole("button", { name: "Add" }));
  return { user, dialog };
}

async function openRowAction(action: string) {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Operations for Shop" }));
  await user.click(await screen.findByRole("menuitem", { name: action }));
  return { user, dialog: await screen.findByRole("dialog") };
}

describe("Repositories page", () => {
  let toast: MockInstance;

  beforeEach(() => {
    signInAsAdmin();
    toast = vi.spyOn(notifications, "show").mockReturnValue("id");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    toast.mockRestore();
  });

  test("lists the repositories, each leading to its own page", async () => {
    const api = stubApi(list(() => pageOf([SHOP])));
    renderPage();
    expect(screen.getByLabelText("Loading…")).toBeInTheDocument();

    const link = await screen.findByRole("link", { name: "Shop" });
    expect(link).toHaveAttribute("href", "/repositories/3");
    expect(link.closest("tr")).toHaveTextContent("kotlin/shop");
    expect(screen.getByRole("table", { name: "Repositories" })).toBeInTheDocument();
    expect(screen.getByText("1 total")).toBeInTheDocument();
    expect(listUrls(api)[0]).toBe("/api/v1/repositories?page=1&pageSize=20&sort=name");
    // With something added, the folders are not asked for.
    expect(asked(api)).toBe(0);
  });

  test("searches by name and sorts by the order of adding", async () => {
    const user = userEvent.setup();
    const api = stubApi(list((url) => pageOf(url.includes("q=zzz") ? [] : [SHOP])));
    renderPage();
    await screen.findByRole("link", { name: "Shop" });

    await user.click(screen.getByRole("button", { name: "Added" }));
    await waitFor(() => expect(listUrls(api).at(-1)).toContain("sort=id"));
    await user.click(screen.getByRole("button", { name: "Added" }));
    await waitFor(() => expect(listUrls(api).at(-1)).toContain("sort=-id"));

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.type(screen.getByRole("textbox", { name: "Name" }), "zzz");
    expect(await screen.findByText("No repository matches this filter.")).toBeInTheDocument();
    expect(listUrls(api).at(-1)).toContain("q=zzz");
    expect(asked(api)).toBe(0);
  });

  test("a regular user reads: no adding, no actions, no folders asked for", async () => {
    signInAsUser();
    const api = stubApi(list(() => pageOf([SHOP])));
    renderPage();
    await screen.findByRole("link", { name: "Shop" });
    expect(screen.queryByRole("button", { name: "Add repository" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Operations for Shop" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("columnheader")).toHaveLength(4);
    expect(asked(api)).toBe(0);
  });

  test("tells a regular user whom to ask when there is nothing", async () => {
    signInAsUser();
    const api = stubApi(list(() => pageOf([])));
    renderPage();
    expect(await screen.findByText("No repository has been added yet. Ask an administrator to add one.")).toBeInTheDocument();
    expect(asked(api)).toBe(0);
  });

  test.each([
    ["no folder was found", [], /Set ALEPH_REPOS_DIR .* searched once a minute\./],
    ["one can be added", [fit("shop")], /Use Add repository to choose one of the folders found\./],
    ["none can be added", [unfit("shop", "SYMLINK")], /none can be added\. Add repository says why\./],
  ])("tells an administrator what to do when %s", async (_when, items, message) => {
    stubApi(list(() => pageOf([])), found(() => items));
    renderPage();
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  test("says that the list could not be loaded", async () => {
    stubApi(list(() => jsonResponse(500, {})));
    renderPage();
    expect(await screen.findByText("Failed to load repositories")).toBeInTheDocument();
    expect(screen.getByText("Load failed (500)")).toBeInTheDocument();
  });

  describe("adding", () => {
    test("offers the folders that can be added first, and says why the others cannot", async () => {
      stubApi(
        list(() => pageOf([SHOP])),
        found(() => [
          fit("plain"),
          unfit("a", "SYMLINK"),
          unfit("b", "GIT_FILE"),
          unfit("c", "COMMONDIR"),
          unfit("d", "ALTERNATES"),
          unfit("e", "UNREADABLE"),
          unfit("gpj\\u202e", "UNSAFE_NAME"),
        ]),
      );
      renderPage();
      const { dialog } = await openAdd();

      expect(await within(dialog).findByRole("radio", { name: "plain" })).not.toBeChecked();
      expect(within(dialog).getAllByRole("radio")).toHaveLength(1);
      const refused = within(dialog).getByRole("list", { name: "Folders that cannot be added" });
      const rows = within(refused).getAllByRole("listitem");
      expect(rows.map((row) => row.textContent)).toEqual([
        expect.stringMatching(/^a.*It is a link/),
        expect.stringMatching(/^b.*a file that points elsewhere/),
        expect.stringMatching(/^c.*commondir/),
        expect.stringMatching(/^d.*borrows its data/),
        expect.stringMatching(/^e.*cannot be read/),
        expect.stringMatching(/^gpj\\u202e.*text-direction characters, written here as \\uXXXX/),
      ]);
      expect(within(dialog).queryByRole("textbox", { name: "Find a folder" })).not.toBeInTheDocument();
      expect(within(dialog).queryByText(/more folders were found/i)).not.toBeInTheDocument();
    });

    test("lists the folders already added after those that can be, apart from the refused ones", async () => {
      stubApi(
        list(() => pageOf([SHOP])),
        found(() => [added("kotlin/shop"), fit("plain"), unfit("linked", "SYMLINK"), { ...unfit("old", "ALTERNATES"), isRegistered: true }]),
      );
      renderPage();
      const { dialog } = await openAdd();

      expect(await within(dialog).findByRole("radio", { name: "plain" })).toBeInTheDocument();
      expect(within(dialog).getAllByRole("radio")).toHaveLength(1);
      const registered = within(dialog).getByRole("list", { name: "Already added" });
      expect(within(registered).getAllByRole("listitem").map((row) => row.textContent)).toEqual(["kotlin/shop", "old"]);
      const refused = within(dialog).getByRole("list", { name: "Folders that cannot be added" });
      expect(within(refused).getAllByRole("listitem")).toHaveLength(1);
      const headings = within(dialog).getAllByText(/^(Folders that can be added|Already added|Folders that cannot be added)$/);
      expect(headings.map((heading) => heading.textContent)).toEqual(["Folders that can be added", "Already added", "Folders that cannot be added"]);
    });

    test.each([
      ["all are added", [added("plain"), added("tools")]],
      ["all that can be are added", [added("plain"), unfit("linked", "SYMLINK")]],
    ])("says so, and offers nothing to send, when %s", async (_when, items) => {
      stubApi(list(() => pageOf([SHOP])), found(() => items));
      renderPage();
      const { dialog } = await openAdd();
      expect(await within(dialog).findByText(/^Every folder that can be added has been added\./)).toBeInTheDocument();
      expect(within(dialog).queryByRole("radio")).not.toBeInTheDocument();
      expect(within(dialog).queryByRole("textbox", { name: "Name" })).not.toBeInTheDocument();
      expect(within(dialog).queryByRole("button", { name: "Add" })).not.toBeInTheDocument();
      expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
    });

    test("narrows a long list, keeping the chosen folder, and says when it was cut", async () => {
      stubApi(list(() => pageOf([SHOP])), found(() => Array.from({ length: 11 }, (_, index) => fit(`repo-${index}`)), true));
      renderPage();
      const { user, dialog } = await openAdd();

      await user.click(await within(dialog).findByRole("radio", { name: "repo-2" }));
      await user.type(within(dialog).getByRole("textbox", { name: "Find a folder" }), "REPO-7");
      expect(within(dialog).getAllByRole("radio").map((radio) => radio.getAttribute("value"))).toEqual(["repo-2", "repo-7"]);
      expect(within(dialog).getByText("More folders were found than can be listed, so some are missing here.")).toBeInTheDocument();
    });

    test("asks for a folder and a name before sending anything", async () => {
      const api = stubApi(list(() => pageOf([SHOP])), found(() => [fit("plain")]));
      renderPage();
      const { user, dialog } = await openAdd();
      await user.click(await within(dialog).findByRole("button", { name: "Add" }));
      expect(within(dialog).getByText("Choose a folder")).toBeInTheDocument();
      expect(within(dialog).getByText("Name must be 1–100 characters")).toBeInTheDocument();
      expect(sent(api, "POST")).toEqual([]);
    });

    test("registers the chosen folder under the trimmed name and lists it", async () => {
      let items: RepositoryResponse[] = [];
      const api = stubApi(
        list(() => pageOf(items)),
        found(() => [fit("kotlin/shop"), fit("tools")]),
        add(() => {
          items = [SHOP];
          return jsonResponse(201, SHOP);
        }),
      );
      renderPage();
      await screen.findByText(/Use Add repository/);
      // The test DOM takes <bdi> for a block and puts spaces into the name; a browser does not.
      await register(/^kotlin ?\/ ?shop$/, "  Shop ");

      expect(await screen.findByRole("link", { name: "Shop" })).toBeInTheDocument();
      expect(sent(api, "POST")).toEqual([JSON.stringify({ location: "kotlin/shop", name: "Shop" })]);
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ message: "Repository added" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    test("a taken name is marked on the name", async () => {
      stubApi(list(() => pageOf([SHOP])), found(() => [fit("plain")]), add(problem(409, REPOSITORY_NAME_TAKEN)));
      renderPage();
      const { dialog } = await register("plain", "Shop");
      await waitFor(() => expect(nameField(dialog)).toHaveAccessibleDescription("Another repository has this name."));
      expect(nameField(dialog)).toHaveAttribute("aria-invalid", "true");
      expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
    });

    test("a folder that someone else added meanwhile is marked, and moves to those already added", async () => {
      let items = [fit("plain"), fit("tools")];
      stubApi(
        list(() => pageOf([SHOP])),
        found(() => items),
        add(() => {
          items = [fit("tools"), added("plain")];
          return jsonResponse(409, { type: REPOSITORY_LOCATION_TAKEN });
        }),
      );
      renderPage();
      const { dialog } = await register("plain", "Plain");
      await waitFor(() => expect(folders(dialog)).toHaveAccessibleDescription("This folder has already been added."));
      expect(within(dialog).queryByRole("radio", { name: "plain" })).not.toBeInTheDocument();
      expect(within(dialog).getByRole("list", { name: "Already added" })).toHaveTextContent("plain");
    });

    test("a folder that is gone by now is marked on the folders, and leaves the list", async () => {
      let items = [fit("plain"), fit("tools")];
      const api = stubApi(
        list(() => pageOf([SHOP])),
        found(() => items),
        add(() => {
          items = [fit("tools")];
          return jsonResponse(409, { type: REPOSITORY_NOT_A_CANDIDATE });
        }),
      );
      renderPage();
      const { dialog } = await register("plain", "Plain");
      await waitFor(() => expect(folders(dialog)).toHaveAccessibleDescription("This folder can no longer be added. Choose another."));
      expect(within(dialog).queryByRole("radio", { name: "plain" })).not.toBeInTheDocument();
      expect(within(dialog).getByRole("radio", { name: "tools" })).not.toBeChecked();
      expect(asked(api)).toBe(2);
    });

    test("says why when the only folder is gone", async () => {
      let items = [fit("plain")];
      stubApi(
        list(() => pageOf([SHOP])),
        found(() => items),
        add(() => {
          items = [];
          return jsonResponse(409, { type: REPOSITORY_NOT_A_CANDIDATE });
        }),
      );
      renderPage();
      const { dialog } = await register("plain", "Plain");
      expect(await within(dialog).findByText("This folder can no longer be added. Choose another.")).toBeInTheDocument();
      expect(within(dialog).getByText(/No Git repository has been found\./)).toBeInTheDocument();
      expect(within(dialog).queryByRole("button", { name: "Add" })).not.toBeInTheDocument();
    });

    test("a 400 is marked on the name", async () => {
      const api = stubApi(list(() => pageOf([SHOP])), found(() => [fit("plain")]), add(problem(400)));
      renderPage();
      const { dialog } = await register("plain", "Plain");
      await waitFor(() => expect(nameField(dialog)).toHaveAccessibleDescription("This name cannot be used. Choose another."));
      // Nothing is wrong with the folders, so they are not asked for again.
      expect(asked(api)).toBe(1);
    });

    test("a name with a character that cannot be seen is refused before sending", async () => {
      const api = stubApi(list(() => pageOf([SHOP])), found(() => [fit("plain")]));
      renderPage();
      const { dialog } = await register("plain", "Pl\u200bain");
      expect(nameField(dialog)).toHaveAccessibleDescription("Name must not hold characters that cannot be seen or that reorder text");
      expect(sent(api, "POST")).toEqual([]);
    });

    test("stays open while the request is under way", async () => {
      const api = mockFetch([list(() => pageOf([SHOP])), found(() => [fit("plain")])]);
      // The request that registers is never answered.
      vi.stubGlobal("fetch", (url: string, init?: RequestInit) => (init?.method === "POST" ? new Promise(() => {}) : api(url, init)));
      renderPage();
      const { user, dialog } = await register("plain", "Plain");
      await waitFor(() => expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeDisabled());
      await user.keyboard("{Escape}");
      expect(screen.getByRole("dialog", { name: "Add repository" })).toBeInTheDocument();
    });

    test("any other failure is said below the form, which a reopening clears", async () => {
      stubApi(list(() => pageOf([SHOP])), found(() => [fit("plain")]), add(problem(500)));
      renderPage();
      const { user, dialog } = await register("plain", "Plain");
      expect(await within(dialog).findByText("Create failed (500)")).toBeInTheDocument();

      await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      const again = await openAdd();
      expect(await within(again.dialog).findByRole("radio", { name: "plain" })).not.toBeChecked();
      expect(nameField(again.dialog)).toHaveValue("");
      expect(within(again.dialog).queryByText("Create failed (500)")).not.toBeInTheDocument();
    });

    test("says that the folders could not be loaded", async () => {
      stubApi(list(() => pageOf([SHOP])), { match: "/api/v1/repository-candidates", respond: () => jsonResponse(500, {}) });
      renderPage();
      const { dialog } = await openAdd();
      expect(await within(dialog).findByText("Failed to load the folders")).toBeInTheDocument();
      expect(within(dialog).queryByRole("button", { name: "Add" })).not.toBeInTheDocument();
    });
  });

  describe("renaming", () => {
    test("starts from the current name and lists the new one", async () => {
      let name = "Shop";
      const api = stubApi(
        list(() => pageOf([repositoryResponse({ name })])),
        rename(() => {
          name = "Market";
          return new Response(null, { status: 204 });
        }),
      );
      renderPage();
      const { user, dialog } = await openRowAction("Rename Shop");
      expect(nameField(dialog)).toHaveValue("Shop");
      await user.clear(nameField(dialog));
      await user.type(nameField(dialog), " Market ");
      await user.click(within(dialog).getByRole("button", { name: "Save" }));

      expect(await screen.findByRole("link", { name: "Market" })).toBeInTheDocument();
      expect(sent(api, "PUT")).toEqual([JSON.stringify({ name: "Market" })]);
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ message: "Repository renamed" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    test.each([
      [409, REPOSITORY_NAME_TAKEN, "Another repository has this name."],
      [400, undefined, "This name cannot be used. Choose another."],
    ])("a %i is marked on the name", async (status, type, message) => {
      stubApi(list(() => pageOf([SHOP])), rename(problem(status, type)));
      renderPage();
      const { user, dialog } = await openRowAction("Rename Shop");
      await user.click(within(dialog).getByRole("button", { name: "Save" }));
      await waitFor(() => expect(nameField(dialog)).toHaveAccessibleDescription(message));
      expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
    });

    test("says any other failure below the form", async () => {
      stubApi(list(() => pageOf([SHOP])), rename(problem(500)));
      renderPage();
      const { user, dialog } = await openRowAction("Rename Shop");
      await user.click(within(dialog).getByRole("button", { name: "Save" }));
      expect(await within(dialog).findByText("Save failed (500)")).toBeInTheDocument();
      expect(within(dialog).getByText("Failed to rename the repository")).toBeInTheDocument();
    });

    test("stays open while the request is under way, and closes on Cancel otherwise", async () => {
      const api = mockFetch([list(() => pageOf([SHOP]))]);
      vi.stubGlobal("fetch", (url: string, init?: RequestInit) => (init?.method === "PUT" ? new Promise(() => {}) : api(url, init)));
      renderPage();
      const first = await openRowAction("Rename Shop");
      await first.user.click(within(first.dialog).getByRole("button", { name: "Cancel" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

      const { user, dialog } = await openRowAction("Rename Shop");
      await user.click(within(dialog).getByRole("button", { name: "Save" }));
      await waitFor(() => expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeDisabled());
      await user.keyboard("{Escape}");
      expect(screen.getByRole("dialog", { name: "Rename repository" })).toBeInTheDocument();
    });

    test("checks the name before sending it", async () => {
      const api = stubApi(list(() => pageOf([SHOP])), rename(problem(500)));
      renderPage();
      const { user, dialog } = await openRowAction("Rename Shop");
      await user.clear(nameField(dialog));
      await user.click(within(dialog).getByRole("button", { name: "Save" }));
      expect(within(dialog).getByText("Name must be 1–100 characters")).toBeInTheDocument();
      expect(sent(api, "PUT")).toEqual([]);
    });

    test("says that the repository is gone, and drops it from the list behind", async () => {
      let items = [SHOP];
      stubApi(
        list(() => pageOf(items)),
        found(() => []),
        rename(() => {
          items = [];
          return jsonResponse(404, {});
        }),
      );
      renderPage();
      const { user, dialog } = await openRowAction("Rename Shop");
      await user.click(within(dialog).getByRole("button", { name: "Save" }));
      expect(await within(dialog).findByText("This repository no longer exists.")).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByRole("link", { name: "Shop", hidden: true })).not.toBeInTheDocument());
    });
  });

  describe("removing", () => {
    test("says that the folder stays, removes and lists what is left", async () => {
      let items = [SHOP];
      const api = stubApi(
        list(() => pageOf(items)),
        found(() => [fit("kotlin/shop")]),
        remove(() => {
          items = [];
          return new Response(null, { status: 204 });
        }),
      );
      renderPage();
      const { user, dialog } = await openRowAction("Remove Shop");
      expect(dialog).toHaveTextContent('Remove "Shop" from Aleph? Its folder and the files in it stay as they are.');
      await user.click(within(dialog).getByRole("button", { name: "Remove" }));

      expect(await screen.findByText(/No repository has been added yet\./)).toBeInTheDocument();
      expect(sent(api, "DELETE")).toHaveLength(1);
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ message: "Repository removed" }));
    });

    test("removing the last one of a later page goes back a page", async () => {
      let total = 21;
      const api = stubApi(
        list((url) => pageOf(url.includes("page=2") ? [SHOP] : [repositoryResponse({ id: 4, name: "Atlas" })], total)),
        remove(() => {
          total = 20;
          return new Response(null, { status: 204 });
        }),
      );
      renderPage();
      await screen.findByRole("link", { name: "Atlas" });
      await userEvent.click(screen.getByRole("button", { name: "Next page" }));
      const { user, dialog } = await openRowAction("Remove Shop");
      await user.click(within(dialog).getByRole("button", { name: "Remove" }));
      expect(await screen.findByRole("link", { name: "Atlas" })).toBeInTheDocument();
      expect(listUrls(api).at(-1)).toContain("page=1");
    });

    test.each([
      [404, "This repository no longer exists."],
      [500, "Action failed (500)"],
    ])("says why a %i removed nothing", async (status, message) => {
      stubApi(list(() => pageOf([SHOP])), remove(problem(status)));
      renderPage();
      const { user, dialog } = await openRowAction("Remove Shop");
      await user.click(within(dialog).getByRole("button", { name: "Remove" }));
      expect(await within(dialog).findByText(message)).toBeInTheDocument();
      expect(within(dialog).getByText("Failed to remove the repository")).toBeInTheDocument();
    });
  });

  test("shows the last index and the job that is not done", async () => {
    stubApi(
      list(() =>
        pageOf([
          repositoryResponse({ currentRevision, latestJob: indexJob() }),
          repositoryResponse({ id: 4, name: "New", latestJob: openJob({ status: "PENDING" }) }),
          repositoryResponse({ id: 5, name: "Old", currentRevision, latestJob: indexJob({ status: "FAILED" }) }),
        ]),
      ),
    );
    renderPage();
    const [shop, fresh, old] = (await screen.findAllByRole("link", { name: /^(Shop|New|Old)$/ })).map(
      (link) => link.closest("tr") as HTMLElement,
    );
    expect(within(shop).getAllByRole("cell")[2]).toHaveTextContent("2026");
    expect(within(shop).queryByText("Succeeded")).not.toBeInTheDocument();
    expect(within(fresh).getAllByRole("cell")[2]).toHaveTextContent("Not indexedWaiting");
    expect(within(old).getAllByRole("cell")[2]).toHaveTextContent("Failed");
  });

  test("asks for an index from the row, and says why it could not", async () => {
    let status = 202;
    const api = stubApi(
      list(() => pageOf([SHOP])),
      {
        method: "POST",
        match: "/api/v1/repositories/3/index-jobs",
        respond: () => jsonResponse(status, { job: openJob(), coalesced: false }),
      },
    );
    const user = userEvent.setup();
    renderPage();
    const indexNow = async () => {
      await user.click(await screen.findByRole("button", { name: "Operations for Shop" }));
      await user.click(await screen.findByRole("menuitem", { name: "Index now: Shop" }));
    };
    await indexNow();
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ message: "Indexing requested" })));
    expect(api.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(1);
    status = 500;
    await indexNow();
    expect(await screen.findByText("Action failed (500)")).toBeInTheDocument();
  });

  test("reads the list again while a job in it is open", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let job = openJob();
    const api = stubApi(list(() => pageOf([repositoryResponse({ latestJob: job })])));
    renderPage();
    expect(await screen.findByText("Running")).toBeInTheDocument();
    job = indexJob({ status: "FAILED" });
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(await screen.findByText("Failed")).toBeInTheDocument();
    const settled = listUrls(api).length;
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(listUrls(api)).toHaveLength(settled);
    vi.useRealTimers();
  });
});

describe("Source links from the list", () => {
  afterEach(() => vi.unstubAllGlobals());

  test("opens the same dialog from a row's menu, and switches the links off", async () => {
    signInAsAdmin();
    const toast = vi.spyOn(notifications, "show").mockReturnValue("id");
    const api = stubApi(list(() => pageOf([repositoryResponse({ sourceControl })])), {
      method: "PUT",
      match: "/api/v1/repositories/3/source-control",
      respond: new Response(null, { status: 204 }),
    });
    renderPage();
    const { user, dialog } = await openRowAction("Source links of Shop");
    expect(dialog).toHaveAccessibleName("Source links");
    expect(dialog).toHaveTextContent("https://github.com/acme/shopGitHub");

    await user.click(within(dialog).getByRole("radio", { name: "Nowhere: show no links" }));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(sent(api, "PUT")).toEqual([JSON.stringify({ choice: "NONE" })]);
    // The list is read again.
    await waitFor(() => expect(listUrls(api)).toHaveLength(2));
    toast.mockRestore();
  });
});
