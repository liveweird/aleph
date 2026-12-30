import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { QueryClient } from "@tanstack/react-query";
import type { RepositoryResponse } from "../api/repositories";
import type { RevisionFile } from "../api/revisions";
import {
  currentRevision,
  elementDetail,
  indexJob,
  kindList,
  repositoryResponse,
  revisionResponse,
  sourceControl,
} from "../test/fixtures";
import { jsonResponse, mockFetch } from "../test/http";
import { act, renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsUser } from "../test/session";
import RepositoryFiles from "./RepositoryFiles";

const INDEXED = repositoryResponse({ currentRevision, latestJob: indexJob() });
const REINDEXED = repositoryResponse({ currentRevision: { ...currentRevision, id: 6 }, latestJob: indexJob() });
const FILES: RevisionFile[] = [
  { path: "src/Cart.kt", status: "INDEXED", bytes: 1200, lines: 30, plugin: "kotlin", elementId: 7, referencesRead: true },
  {
    path: "src/Bad\u200B.kt",
    status: "SYNTAX_ERRORS",
    bytes: 10,
    lines: 0,
    syntaxErrors: 3,
    plugin: "kotlin",
    referencesRead: true,
  },
  { path: "vendor/lib", status: "SKIPPED", skipReason: "SUBMODULE", referencesRead: false },
];

interface Answers {
  repository?: () => RepositoryResponse;
  files?: (url: string) => RevisionFile[] | Response | Promise<Response>;
}

function stubApi(answers: Answers = {}) {
  const api = mockFetch([
    { match: "/api/v1/repositories/3", respond: () => jsonResponse(200, answers.repository?.() ?? INDEXED) },
    { match: /\/api\/v1\/revisions\/\d+$/, respond: () => jsonResponse(200, revisionResponse()) },
    { match: "/api/v1/kinds", respond: () => jsonResponse(200, kindList) },
    {
      match: /\/api\/v1\/revisions\/\d+\/files\?/,
      respond: (url) => {
        const found = answers.files?.(url) ?? FILES;
        return Array.isArray(found) ? jsonResponse(200, { items: found, page: 1, pageSize: 20, total: found.length }) : found;
      },
    },
    { match: "/api/v1/revisions/5/elements/7", respond: () => jsonResponse(200, elementDetail()) },
  ]);
  vi.stubGlobal("fetch", api);
  return api;
}

function renderPage(queryClient?: QueryClient) {
  return renderWithProviders(
    <Routes>
      <Route path="/repositories/:id/files" element={<RepositoryFiles />} />
    </Routes>,
    { route: "/repositories/3/files", queryClient },
  );
}

const lastQuery = (api: ReturnType<typeof stubApi>) =>
  new URLSearchParams(
    api.mock.calls
      .map(([url]) => url)
      .filter((url) => url.includes("/files?"))
      .at(-1)
      ?.split("?")[1],
  );
const table = () => screen.findByRole("table", { name: "Files" });

describe("Files page", () => {
  beforeEach(() => signInAsUser());

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  test("says of each file whether and how far it was read", async () => {
    stubApi();
    renderPage();
    const files = await table();
    await within(files).findAllByRole("row", { name: /kotlin/ });
    const [, read, errors, skipped] = within(files).getAllByRole("row");
    const cells = (row: HTMLElement) => within(row).getAllByRole("cell").map((cell) => cell.textContent);
    expect(cells(read)).toEqual(["src/Cart.kt", "Indexed", "30", "1.2 kB", "kotlin"]);
    expect(cells(errors)).toEqual([
      "src/Bad\\u200B.kt",
      "Has syntax errorsPlaces the parser could not take: 3",
      "0",
      "10 bytes",
      "kotlin",
    ]);
    // Not read is not the same as empty.
    expect(cells(skipped)).toEqual(["vendor/lib", "SkippedA submodule, which is not read", "not read", "not read", "—"]);
  });

  test("says of a file read only for its declarations that its dependencies are missing", async () => {
    stubApi({
      files: () => [
        { path: "src/Big.kt", status: "INDEXED", bytes: 9, lines: 1, syntaxErrors: 0, plugin: "kotlin", referencesRead: false },
      ],
    });
    renderPage();
    const files = await table();
    const row = await within(files).findByRole("row", { name: /Big\.kt/ });
    // No places the parser could not take is not worth a line.
    expect(within(row).getAllByRole("cell")[1]?.textContent).toBe("IndexedReferences not read: dependencies are missing");
  });

  test("opens the element of a file", async () => {
    stubApi();
    const user = userEvent.setup();
    renderPage();
    const files = await table();
    const path = await within(files).findByRole("link", { name: /Cart\.kt$/ });
    expect(path.getAttribute("href")).toMatch(/^\/repositories\/3\/element\?revision=5&id=\d+$/);
    await user.click(path);
    expect(await screen.findByRole("dialog", { name: "Cart" })).toBeInTheDocument();
  });

  test("filters by path and by how far a file was read, and sorts by path", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderPage();
    const files = await table();
    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.type(screen.getByRole("textbox", { name: "Path" }), "src");
    await user.click(screen.getByRole("combobox", { name: "Read" }));
    await user.click(await screen.findByRole("option", { name: "Skipped" }));
    await waitFor(() => expect(lastQuery(api).get("q")).toBe("src"));
    expect(lastQuery(api).get("status")).toBe("SKIPPED");
    await user.click(screen.getByRole("combobox", { name: "Read" }));
    await user.click(await screen.findByRole("option", { name: "Any" }));
    await waitFor(() => expect(lastQuery(api).get("status")).toBeNull());
    await user.click(within(files).getByRole("button", { name: "Path" }));
    await waitFor(() => expect(lastQuery(api).get("sort")).toBe("-path"));
  });

  test("keeps the filters of this device, and drops what is not a value", async () => {
    localStorage.setItem("aleph.viewSettings.files.filter.status", JSON.stringify("NONSENSE"));
    const api = stubApi();
    renderPage();
    await table();
    await waitFor(() => expect(lastQuery(api).get("status")).toBeNull());
  });

  test.each([
    [undefined, "No file is listed."],
    ["src", "No file matches these filters."],
  ])("says that the list is empty (filter %s)", async (path, words) => {
    if (path) localStorage.setItem("aleph.viewSettings.files.filter.path", JSON.stringify(path));
    stubApi({ files: () => [] });
    renderPage();
    expect(await screen.findByText(words)).toBeInTheDocument();
  });

  test("says that the files could not be loaded", async () => {
    stubApi({ files: () => jsonResponse(500, {}) });
    renderPage();
    expect(await screen.findByText("Failed to load the files")).toBeInTheDocument();
  });

  test("has nothing to list before the first index", async () => {
    stubApi({ repository: () => repositoryResponse() });
    renderPage();
    expect(await screen.findByText("Not indexed yet")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  test("never shows the files of a replaced index as the new one's", async () => {
    let repository = INDEXED;
    const api = stubApi({
      repository: () => repository,
      files: (url) => (url.includes("/revisions/6/") ? new Promise<Response>(() => {}) : FILES),
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderPage(client);
    const files = await table();
    await within(files).findByRole("link", { name: /Cart\.kt$/ });

    repository = REINDEXED;
    await act(() => client.invalidateQueries({ queryKey: ["repositories"] }));
    await waitFor(() => expect(api.mock.calls.some(([url]) => url.includes("/revisions/6/files?"))).toBe(true));
    expect(within(files).queryByRole("link", { name: /Cart\.kt$/ })).not.toBeInTheDocument();
  });

  test("gives the focus back to the file the panel was opened from", async () => {
    stubApi();
    const user = userEvent.setup();
    renderPage();
    const file = await within(await table()).findByRole("link", { name: /Cart\.kt$/ });
    file.focus();
    await user.keyboard("{Enter}");
    await screen.findByRole("dialog", { name: "Cart" });
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(file).toHaveFocus());
  });

  test("asks which index is current when the listed one is gone", async () => {
    let repository = INDEXED;
    stubApi({
      repository: () => repository,
      files: (url) => {
        if (url.includes("/revisions/6/")) return [{ path: "src/New.kt", status: "INDEXED", referencesRead: true }];
        repository = REINDEXED;
        return jsonResponse(404, {});
      },
    });
    renderPage();
    expect(await screen.findByRole("row", { name: /New\.kt/ })).toBeInTheDocument();
  });
});

describe("Files page, with the repository's address known", () => {
  beforeEach(() => signInAsUser());

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  const at = (commit: string, path: string) => `https://github.com/acme/shop/blob/${commit}/${path}`;
  const SHA = currentRevision.commit.id;

  test("leads from each file to its page at the indexed commit, and nowhere from a submodule", async () => {
    stubApi({ repository: () => ({ ...INDEXED, sourceControl }) });
    renderPage();
    const files = await table();

    const link = await within(files).findByRole("link", { name: "Open src/Cart.kt in github.com/acme/shop" });
    expect(link).toHaveAttribute("href", at(SHA, "src/Cart.kt"));
    // Beside the link to the element, never inside it.
    expect(within(files).getByRole("link", { name: /Cart\.kt$/ })).not.toContainElement(link);
    expect(within(files).getByRole("link", { name: "Open src/Bad\\u200B.kt in github.com/acme/shop" })).toHaveAttribute(
      "href",
      at(SHA, "src/Bad%E2%80%8B.kt"),
    );
    expect(within(within(files).getAllByRole("row")[3]).queryByRole("link")).not.toBeInTheDocument();
  });

  test("never links what an earlier revision held at the commit of a newer one", async () => {
    const newer = "fedcba9876543210fedcba9876543210fedcba98";
    let repository = { ...INDEXED, sourceControl };
    let answer: (response: Response) => void = () => {};
    stubApi({
      repository: () => repository,
      files: (url) => (url.includes("/revisions/6/") ? new Promise<Response>((resolve) => (answer = resolve)) : FILES),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderPage(queryClient);
    await userEvent.click(await screen.findByRole("link", { name: /Cart\.kt$/ }));
    const drawer = await screen.findByRole("dialog", { name: "Cart" });
    expect(within(drawer).getByRole("link", { name: /^Open src/ })).toHaveAttribute(
      "href",
      `${at(SHA, "src/main/kotlin/shop/cart/Cart.kt")}#L12-L30`,
    );

    repository = {
      ...REINDEXED,
      sourceControl,
      currentRevision: { ...currentRevision, id: 6, commit: { ...currentRevision.commit, id: newer } },
    };
    await act(() => queryClient.invalidateQueries({ queryKey: ["repositories"] }));

    // The rows and the panel of the earlier revision are gone before there is anything of the newer one.
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.queryByRole("link", { name: /^Open / })).not.toBeInTheDocument();

    await act(async () => answer(jsonResponse(200, { items: [FILES[0]], page: 1, pageSize: 20, total: 1 })));
    expect(await screen.findByRole("link", { name: "Open src/Cart.kt in github.com/acme/shop" })).toHaveAttribute(
      "href",
      at(newer, "src/Cart.kt"),
    );
  });

  test("says of a settings file with lines that are no setting that it was read in part", async () => {
    stubApi({
      files: () => [
        {
          path: "app/application.properties",
          status: "SYNTAX_ERRORS",
          bytes: 9,
          lines: 2,
          syntaxErrors: 4,
          plugin: "appsettings",
          referencesRead: true,
        },
      ],
    });
    renderPage();
    const files = await table();
    const row = await within(files).findByRole("row", { name: /application\.properties/ });
    expect(within(row).getAllByRole("cell")[1]?.textContent).toBe(
      "Read in partEntries not taken: 4. Aleph leaves out a name that is none of a setting, in a YAML file a value it does not follow, and in a .properties file an empty setting with no dot in its name and all that follows a line it does not understand.",
    );
  });

  test("says of a settings file where the reading stopped that what is left cannot be counted", async () => {
    stubApi({
      files: () => [
        {
          path: "app/application.yml",
          status: "SYNTAX_ERRORS",
          bytes: 9,
          lines: 2,
          syntaxErrors: 0,
          plugin: "appsettings",
          referencesRead: true,
        },
      ],
    });
    renderPage();
    const files = await table();
    const row = await within(files).findByRole("row", { name: /application\.yml/ });
    expect(within(row).getAllByRole("cell")[1]?.textContent).toBe(
      "Read in partAleph stopped at a line it does not understand. Entries before and after that line may be missing, and they cannot be counted.",
    );
  });
});
