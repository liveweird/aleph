import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from "vitest";
import userEvent from "@testing-library/user-event";
import { notifications } from "@mantine/notifications";
import { Route, Routes } from "react-router-dom";
import { QueryClient } from "@tanstack/react-query";
import type { IndexJob, IndexJobErrorCode } from "../api/indexJobs";
import type { RepositoryResponse } from "../api/repositories";
import i18n from "../i18n";
import { currentRevision, indexJob, kindList, openJob, repositoryResponse, revisionResponse, sourceControl } from "../test/fixtures";
import { jsonResponse, mockFetch, type MockRoute } from "../test/http";
import { act, renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsAdmin, signInAsUser } from "../test/session";
import RepositoryDetails from "./RepositoryDetails";

function renderPage(route = "/repositories/3", queryClient?: QueryClient) {
  return renderWithProviders(
    <Routes>
      <Route path="/repositories/:id" element={<RepositoryDetails />} />
      <Route path="/repositories" element={<p>the list</p>} />
    </Routes>,
    { route, queryClient },
  );
}

const INDEXED = repositoryResponse({ currentRevision, latestJob: indexJob() });

interface Answers {
  repository?: () => RepositoryResponse | Response;
  revision?: () => Response;
  jobs?: (url: string) => IndexJob[] | Response;
  request?: () => Response;
  cancel?: () => Response;
  save?: () => Response | Promise<Response>;
}

function stubApi(answers: Answers = {}) {
  const routes: MockRoute[] = [
    {
      method: "PUT",
      match: "/api/v1/repositories/3/source-control",
      respond: answers.save ?? (() => new Response(null, { status: 204 })),
    },
    {
      match: "/api/v1/repositories/3",
      respond: () => {
        const found = answers.repository?.() ?? INDEXED;
        return found instanceof Response ? found : jsonResponse(200, found);
      },
    },
    { match: "/api/v1/revisions/5", respond: answers.revision ?? (() => jsonResponse(200, revisionResponse())) },
    { match: "/api/v1/kinds", respond: () => jsonResponse(200, kindList) },
    {
      match: "/api/v1/repositories/3/index-jobs",
      respond: (url) => {
        const found = answers.jobs?.(url) ?? [indexJob()];
        return found instanceof Response ? found : jsonResponse(200, { items: found, page: 1, pageSize: 20, total: found.length });
      },
    },
    {
      method: "POST",
      match: "/api/v1/repositories/3/index-jobs",
      respond: answers.request ?? (() => jsonResponse(202, { job: openJob(), coalesced: false })),
    },
    {
      method: "POST",
      match: "/api/v1/index-jobs/11/cancel",
      respond: answers.cancel ?? (() => jsonResponse(202, openJob({ cancelRequestedAt: 1 }))),
    },
  ];
  const api = mockFetch(routes);
  vi.stubGlobal("fetch", api);
  return api;
}

const posted = (api: ReturnType<typeof stubApi>) => api.mock.calls.filter(([, init]) => init?.method === "POST").map(([url]) => url);
const section = (name: string) => screen.getByRole("heading", { level: 3, name }).closest("section") as HTMLElement;
const value = (container: HTMLElement, term: string) =>
  within(container).getByText(term, { selector: "dt" }).nextElementSibling as HTMLElement;
const notice = (title: string) => screen.findByText(title).then((node) => node.closest('[role="group"]') as HTMLElement);
const repositoryReads = (api: ReturnType<typeof stubApi>) =>
  api.mock.calls.filter(([url]) => url === "/api/v1/repositories/3").length;

describe("Repository overview", () => {
  let toast: MockInstance;

  beforeEach(() => {
    signInAsUser();
    toast = vi.spyOn(notifications, "show").mockReturnValue("id");
  });

  afterEach(() => {
    vi.useRealTimers();
    toast.mockRestore();
    vi.unstubAllGlobals();
  });

  test("shows the name, the folder, when it was added and the pages of the repository", async () => {
    stubApi();
    renderPage();
    expect(screen.getByRole("heading", { level: 2, name: "Repository" })).toBeInTheDocument();
    expect(screen.getByLabelText("Loading…")).toBeInTheDocument();

    expect(await screen.findByRole("heading", { level: 2, name: "Shop" })).toBeInTheDocument();
    expect(screen.getByText("Folder").nextElementSibling).toHaveTextContent("kotlin/shop");
    // The day depends on the time zone of the run; the year does not.
    expect(screen.getByText("Added").nextElementSibling).toHaveTextContent("2026");
    expect(screen.getByRole("link", { name: "Back to repositories" })).toHaveAttribute("href", "/repositories");
    const pages = screen.getByRole("navigation", { name: "Repository pages" });
    expect(within(pages).getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
    expect(within(pages).getByRole("link", { name: "Graph" })).toHaveAttribute("href", "/repositories/3/graph");
    expect(within(pages).getByRole("link", { name: "Elements" })).toHaveAttribute("href", "/repositories/3/elements");
    expect(within(pages).getByRole("link", { name: "Files" })).toHaveAttribute("href", "/repositories/3/files");
  });

  test("leads to the graph once there is something to draw", async () => {
    stubApi();
    renderPage();

    expect(await screen.findByRole("link", { name: "Open the graph" })).toHaveAttribute("href", "/repositories/3/graph");
  });

  test("offers no graph of a repository that has no revision", async () => {
    stubApi({ repository: () => repositoryResponse(), jobs: () => [] });
    renderPage();
    await screen.findByRole("heading", { level: 2, name: "Shop" });

    expect(screen.queryByRole("link", { name: "Open the graph" })).not.toBeInTheDocument();
  });

  test("shows the commit, what was read, what was found and what produced it", async () => {
    stubApi();
    renderPage();
    await screen.findByRole("heading", { level: 3, name: "Indexed commit" });

    const commit = section("Indexed commit");
    expect(value(commit, "Commit")).toHaveTextContent("0123456789");
    expect(value(commit, "Message")).toHaveTextContent("Add the cart");

    const coverage = section("How far the reading got");
    expect(value(coverage, "Files indexed")).toHaveTextContent("110");
    expect(value(coverage, "Files with syntax errors")).toHaveTextContent("4");
    // Of a settings file more may be missing than the parts that were not understood.
    expect(coverage).toHaveTextContent("Of a settings file, Aleph leaves out what it does not understand, and in places all that follows it.");
    expect(value(coverage, "Files skipped")).toHaveTextContent("6");
    expect(value(coverage, "Files no language reads")).toHaveTextContent("40");
    expect(value(coverage, "Lines read")).toHaveTextContent("61,234");
    expect(value(coverage, "Size read")).toHaveTextContent("2.5 MB");
    expect(within(coverage).getByRole("row", { name: /Too large to parse 6/ })).toBeInTheDocument();
    expect(within(coverage).queryByRole("alert")).not.toBeInTheDocument();

    expect(within(section("Elements")).getByRole("row", { name: /Type 42/ })).toBeInTheDocument();
    // Why this total need not be the element list's.
    expect(section("Elements")).toHaveTextContent("outside the repository and elements a framework derives are not counted");
    expect(within(section("Dependencies")).getByRole("row", { name: "Call or reference 300 20 9" })).toBeInTheDocument();

    const references = section("References");
    expect(value(references, "References in the code")).toHaveTextContent("100");
    expect(value(references, "Exact")).toHaveTextContent("50 (50%)");
    expect(value(references, "Unresolved")).toHaveTextContent("12 (12%)");
    expect(within(references).getByText("Not found: 4, type unknown: 7, too many targets: 1.")).toBeInTheDocument();
    expect(await within(references).findByRole("row", { name: "calls 100 50 10 5 20 3 12" })).toBeInTheDocument();

    const produced = section("What produced this index");
    expect(within(produced).getByRole("row", { name: /parse-kotlin 1\.2/ })).toBeInTheDocument();
    expect(within(produced).getByRole("row", { name: "kotlin 120" })).toBeInTheDocument();
  });

  test("says beside the counts how many files have no dependencies for want of their references", async () => {
    const files = { indexed: 110, syntaxErrors: 4, skipped: 6, noLanguage: 40, withoutReferences: 3 };
    stubApi({ revision: () => jsonResponse(200, revisionResponse({ files })) });
    renderPage();
    await screen.findByRole("heading", { level: 3, name: "References" });
    const coverage = section("How far the reading got");
    expect(coverage).toHaveTextContent("Read without errors. References not read in 3 of them");
    expect(coverage).toHaveTextContent("Links and submodules are among them.");
    expect(section("Dependencies")).toHaveTextContent("references were not read: 3.");
  });

  test("does not say that there are none, or 0, where the references of no file were read", async () => {
    const none = { references: 0, exact: 0, container: 0, candidate: 0, external: 0, prefix: 0, unresolved: 0, notFound: 0, receiverUnknown: 0, tooMany: 0 };
    const files = { indexed: 12, syntaxErrors: 0, skipped: 0, noLanguage: 0, withoutReferences: 12 };
    stubApi({
      revision: () => jsonResponse(200, revisionResponse({ files, dependencies: [], resolution: { total: none, byKind: [] } })),
    });
    renderPage();
    await screen.findByRole("heading", { level: 3, name: "References" });
    expect(section("Dependencies")).toHaveTextContent("references were not read: 12.");
    expect(section("Dependencies")).not.toHaveTextContent("No dependencies were found");
    expect(section("References")).toHaveTextContent("Not measured: the references of no file were read.");
    expect(section("References")).not.toHaveTextContent("Exact");
  });

  test("says nothing of missing references when every file had them read", async () => {
    stubApi();
    renderPage();
    await screen.findByRole("heading", { level: 3, name: "References" });
    expect(section("How far the reading got")).toHaveTextContent("Read without errors.");
    expect(section("Dependencies")).not.toHaveTextContent("Dependencies are missing");
  });

  test("says what was not computed rather than showing nothing or zero", async () => {
    stubApi({
      revision: () =>
        jsonResponse(
          200,
          revisionResponse({
            elements: undefined,
            dependencies: undefined,
            resolution: undefined,
            skipped: [],
            unlisted: [{ reason: "PATH_TOO_LONG", count: 2 }],
          }),
        ),
    });
    renderPage();
    await screen.findByRole("heading", { level: 3, name: "References" });
    expect(within(section("Elements")).getByText(/made without reading declarations/)).toBeInTheDocument();
    expect(section("Elements")).not.toHaveTextContent("are not counted");
    expect(within(section("Dependencies")).getByText(/made without binding names/)).toBeInTheDocument();
    expect(within(section("References")).getByText(/not the same as nothing unresolved/)).toBeInTheDocument();
    expect(within(section("How far the reading got")).getByRole("alert")).toHaveTextContent("Paths that are too long: 2");
  });

  test("says that the counts of the history are of all of it, while a period is chosen", async () => {
    const history = {
      state: "COMPLETE" as const,
      commits: 1218,
      changes: 10_766,
      readings: { kinds: [], changes: [], notCompared: 0, renames: { found: 0, current: 0, partialCommits: 0 } },
    };
    stubApi({ revision: () => jsonResponse(200, revisionResponse({ history })) });
    renderPage("/repositories/3?last=30d");

    await screen.findByRole("heading", { level: 3, name: "History" });

    expect(screen.getByRole("combobox", { name: "Period of history" })).toHaveValue("Last 30 days");
    expect(screen.getByRole("link", { name: "Open the graph" })).toHaveAttribute("href", "/repositories/3/graph?last=30d");
    expect(screen.getByText(/^History numbers count/)).toBeInTheDocument();
    expect(section("History")).toHaveTextContent("This counts the whole history; it does not follow the period.");
    expect(value(section("History"), "Commits")).toHaveTextContent("1,218");
  });

  test.each([
    ["is not complete", { state: "INCOMPLETE" as const, commits: 0, changes: 0 }],
    ["was never read", undefined],
  ])("offers no period and names none where the history %s", async (_, history) => {
    const api = stubApi({ revision: () => jsonResponse(200, revisionResponse({ history })) });
    renderPage("/repositories/3?last=30d");

    await screen.findByRole("heading", { level: 3, name: "History" });

    expect(api.mock.calls.map(([url]) => url)).toContain("/api/v1/revisions/5");
    expect(screen.queryByRole("combobox", { name: "Period of history" })).not.toBeInTheDocument();
    expect(screen.queryByText(/History numbers count/)).not.toBeInTheDocument();
    // The server ignores it, so nothing is left to say of it, or to carry on.
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Open the graph" })).toHaveAttribute("href", "/repositories/3/graph"),
    );
    expect(screen.queryByText(/does not follow the period/)).not.toBeInTheDocument();
  });

  test("says what the commits and their changes were read as", async () => {
    const readings = {
      kinds: [
        { kind: "FIX" as const, commits: 135 },
        { kind: "UNKNOWN" as const, commits: 1 },
      ],
      changes: [
        { nature: "REAL" as const, changes: 1990 },
        { nature: "COMMENTS" as const, changes: 110 },
      ],
      notCompared: 8666,
      renames: { found: 77, current: 12, partialCommits: 0 },
    };
    const history = { state: "COMPLETE" as const, commits: 1218, changes: 10_766, readings };
    stubApi({ revision: () => jsonResponse(200, revisionResponse({ history })) });
    const { unmount } = renderPage();
    await screen.findByRole("heading", { level: 3, name: "History" });
    expect(value(section("History"), "Commits")).toHaveTextContent("1,218");
    expect(value(section("History"), "Renames found")).toHaveTextContent("77");
    expect(value(section("History"), "Files with an earlier path")).toHaveTextContent("12");
    expect(within(section("History")).getByRole("row", { name: "Fix 135" })).toBeInTheDocument();
    expect(within(section("History")).getByRole("row", { name: "Unknown 1" })).toBeInTheDocument();
    expect(within(section("History")).getByRole("row", { name: "Only comments 110" })).toBeInTheDocument();
    expect(within(section("History")).getByRole("row", { name: "Not compared 8,666" })).toBeInTheDocument();
    expect(section("History")).not.toHaveTextContent("may be missing");
    unmount();

    const partial = { ...history, readings: { ...readings, renames: { found: 77, current: 12, partialCommits: 2 } } };
    stubApi({ revision: () => jsonResponse(200, revisionResponse({ history: partial })) });
    renderPage();
    await screen.findByRole("heading", { level: 3, name: "History" });
    expect(section("History")).toHaveTextContent("Some may be missing: commits with too many or too large files to compare: 2.");
  });

  test.each([
    [undefined, "made before Aleph read the history"],
    [{ state: "SHALLOW" as const }, "git fetch --unshallow"],
    [{ state: "TOO_LARGE" as const }, "more commits or changes than Aleph stores"],
    [{ state: "UNREADABLE" as const }, "git fsck"],
    [{ state: "INCOMPLETE" as const }, "The next index goes on from there."],
    [{ state: "COMPLETE" as const, commits: 5, changes: 9 }, "Not all commits have been read for their kind"],
  ])("says why the history or its readings are missing (%o)", async (history, words) => {
    stubApi({ revision: () => jsonResponse(200, revisionResponse({ history })) });
    renderPage();
    await screen.findByRole("heading", { level: 3, name: "History" });
    expect(section("History")).toHaveTextContent(words);
    expect(within(section("History")).queryByRole("table")).not.toBeInTheDocument();
  });

  test("says that nothing was found where that is what was computed", async () => {
    const none = { references: 0, exact: 0, container: 0, candidate: 0, external: 0, prefix: 0, unresolved: 0, notFound: 0, receiverUnknown: 0, tooMany: 0 };
    stubApi({
      revision: () =>
        jsonResponse(200, revisionResponse({ elements: [], dependencies: [], resolution: { total: none, byKind: [] } })),
    });
    renderPage();
    await screen.findByRole("heading", { level: 3, name: "References" });
    expect(screen.getByText("No elements were found.")).toBeInTheDocument();
    expect(screen.getByText("No dependencies were found.")).toBeInTheDocument();
    // There is no whole to take a share of.
    expect(value(section("References"), "Exact")).toHaveTextContent(/^0$/);
  });

  test.each([
    [false, "An administrator can start the index."],
    [true, "Use Index now to read it."],
  ])("says that a repository was never indexed (administrator: %s)", async (admin, words) => {
    if (admin) signInAsAdmin();
    stubApi({ repository: () => repositoryResponse(), jobs: () => [] });
    renderPage();
    const never = await notice("Not indexed yet");
    expect(never).toHaveTextContent(words);
    expect(within(never).getByRole("status")).toHaveTextContent(/^Not indexed yet$/);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(await screen.findByText("No index job yet.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 3, name: "Indexed commit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Index now" }) !== null).toBe(admin);
  });

  test("shows a first job waiting, and one that will be tried again", async () => {
    stubApi({
      repository: () => repositoryResponse({ latestJob: openJob({ status: "PENDING", attempt: 1, phase: undefined, startedAt: undefined }) }),
      jobs: () => [openJob({ status: "PENDING", attempt: 0, phase: undefined, startedAt: undefined })],
    });
    renderPage();
    const waiting = await notice("Waiting for the worker");
    expect(waiting).toHaveTextContent("Attempt 1 of 4 did not finish");
    expect(waiting).toHaveTextContent("There are no results to show yet.");
  });

  test.each([
    [openJob({ phase: "LISTING", filesTotal: undefined }), "Listing the files of the commit.", false],
    [openJob({ filesTotal: undefined }), "Files read: 30.", false],
    [openJob({ filesTotal: 120 }), "Files read: 30 of 120.", true],
    [openJob({ filesTotal: 0, filesDone: 0 }), "Files read: 0 of 0.", false],
    [openJob({ filesTotal: 120 }), "Step 1 of 2: what the files declare.", true],
    [openJob({ phase: "RESOLVING", filesDone: 2, filesTotal: 120 }), "Step 2 of 2: what they refer to.Files read: 2 of 120.", true],
    [openJob({ phase: "RESOLVING", filesTotal: undefined }), "Step 2 of 2: what they refer to.Files read: 30.", false],
  ])("follows a running job", async (job, words, bar) => {
    stubApi({ repository: () => repositoryResponse({ latestJob: job }), jobs: () => [job] });
    renderPage();
    expect(await notice("Reading the code")).toHaveTextContent(words);
    expect(screen.queryByRole("progressbar", { name: "Files read" }) !== null).toBe(bar);
  });

  test.each([
    [openJob({ phase: "HISTORY", commitsDone: 0, commitsTotal: undefined }), "Last step: the history of the repository.", false],
    [openJob({ phase: "HISTORY", commitsDone: 0, commitsTotal: 0 }), "Last step: the history of the repository.", false],
    [openJob({ phase: "HISTORY", commitsDone: 300, commitsTotal: 1218 }), "New commits read: 300 of 1,218.", true],
  ])("follows the reading of the history", async (job, words, bar) => {
    stubApi({ repository: () => repositoryResponse({ latestJob: job }), jobs: () => [job] });
    renderPage();
    const shown = await notice("Reading the code");
    expect(shown).toHaveTextContent(words);
    expect(shown).not.toHaveTextContent("Files read");
    expect(screen.queryByRole("progressbar", { name: "New commits read" }) !== null).toBe(bar);
    const jobs = await screen.findByRole("table", { name: "Index jobs" });
    expect(await within(jobs).findByText("reading the history")).toBeInTheDocument();
  });

  test("says in the list of jobs which of the two passes is under way", async () => {
    const job = openJob({ phase: "RESOLVING", filesDone: 2 });
    stubApi({ repository: () => repositoryResponse({ latestJob: job }), jobs: () => [job, indexJob({ id: 10 })] });
    renderPage();
    const jobs = await screen.findByRole("table", { name: "Index jobs" });
    expect(await within(jobs).findByText("step 2 of 2")).toBeInTheDocument();
    expect(within(jobs).queryByText("step 1 of 2")).not.toBeInTheDocument();
  });

  test("keeps the earlier results readable while a new index runs", async () => {
    const job = openJob({ cancelRequestedAt: 1 });
    stubApi({ repository: () => repositoryResponse({ currentRevision, latestJob: job }), jobs: () => [job] });
    signInAsAdmin();
    renderPage();
    const running = await notice("Reading the code");
    expect(running).toHaveTextContent("Cancellation requested");
    expect(running).toHaveTextContent("Results come from the earlier index of commit 0123456789");
    expect(await screen.findByRole("heading", { level: 3, name: "Indexed commit" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Index now" })).toBeDisabled();
    const jobs = await screen.findByRole("table", { name: "Index jobs" });
    expect(await within(jobs).findByText("cancellation requested")).toBeInTheDocument();
    expect(within(jobs).queryByRole("button", { name: /Cancel/ })).not.toBeInTheDocument();
  });

  test.each([
    ["REPOSITORY_UNSAFE", "SYMLINK", "Links are not followed"],
    ["REPOSITORY_UNSAFE", "GIT_FILE", "Its .git is a file that points elsewhere"],
    ["REPOSITORY_UNSAFE", "UNREADABLE", "This is a matter of permissions"],
    ["REPOSITORY_UNSAFE", "LOCATION", "not a plain path under the folder of repositories"],
    ["REPOSITORY_UNSAFE", "OUTSIDE_ROOT", "leads out of the folder of repositories"],
    ["REPOSITORY_UNSAFE", "REF", "HEAD leads to something that is not under refs/."],
    ["REPOSITORY_CORRUPT", "REF", "HEAD goes through too many symbolic refs."],
    ["REPOSITORY_EMPTY", undefined, "The branch that HEAD names has no commit."],
    ["REPOSITORY_UNSUPPORTED", "shallow", "Detail: shallow"],
    ["BUILD_TOO_LARGE", "PROJECT_FILES", "There are over 1,000 settings files."],
    ["BUILD_TOO_LARGE", "PROJECT_TEXT", "The settings files hold over 8 MiB of text together."],
    ["BUILD_TOO_LARGE", "MODULES", "The build names over 10,000 modules."],
    ["BUILD_TOO_LARGE", "ELEMENTS", "It has over 3,000,000 elements."],
    ["BUILD_TOO_LARGE", "ROWS", "Its dependencies and unresolved names take over 20,000,000 rows."],
    // The schema of the parser step's contract names it; this one does not yet.
    ["PARSER_UNAVAILABLE" as IndexJobErrorCode, undefined, "A parser is missing or does not start."],
  ] as const)("says in plain words why the last index failed (%s)", async (errorCode, errorDetail, words) => {
    const job = indexJob({ status: "FAILED", errorCode, errorDetail, revisionId: undefined });
    stubApi({ repository: () => repositoryResponse({ currentRevision, latestJob: job }), jobs: () => [job] });
    renderPage();
    const failed = await notice("The last index failed");
    expect(failed).toHaveTextContent(words);
    expect(failed).toHaveTextContent("earlier index of commit 0123456789");
  });

  test("says that the last index was cancelled, and shows one that never started", async () => {
    const job = indexJob({ status: "CANCELLED", startedAt: undefined, filesDone: 0, revisionId: undefined });
    stubApi({ repository: () => repositoryResponse({ latestJob: job }), jobs: () => [job] });
    renderPage();
    expect(await notice("The last index was cancelled")).toHaveTextContent("There are no results to show yet.");
    const jobs = await screen.findByRole("table", { name: "Index jobs" });
    expect(await within(jobs).findByText("Cancelled")).toBeInTheDocument();
    expect(within(jobs).getAllByRole("cell", { name: "—" }).length).toBeGreaterThanOrEqual(3);
  });

  test("lists the jobs with their outcome, and filters them by status", async () => {
    const api = stubApi({
      jobs: (url) =>
        url.includes("status=FAILED")
          ? []
          : [indexJob(), indexJob({ id: 10, status: "FAILED", errorCode: "JOB_TIME_LIMIT", errorDetail: "read", filesTotal: undefined })],
    });
    const user = userEvent.setup();
    renderPage();
    const jobs = await screen.findByRole("table", { name: "Index jobs" });
    expect(await within(jobs).findByText("120 of 120")).toBeInTheDocument();
    expect(within(jobs).getByText(/ran for an hour, all attempts together/)).toBeInTheDocument();
    expect(within(jobs).getByText("read")).toBeInTheDocument();
    expect(within(jobs).getAllByText("1 of 4")).toHaveLength(2);
    // A user who is no administrator cannot cancel.
    expect(within(jobs).queryByRole("button")).not.toBeInTheDocument();
    expect(api.mock.calls.some(([url]) => url.includes("page=1&pageSize=20&sort=-requestedAt"))).toBe(true);

    await user.click(screen.getByRole("combobox", { name: "Job status" }));
    await user.click(await screen.findByRole("option", { name: "Failed" }));
    expect(await within(jobs).findByText("No job has this status.")).toBeInTheDocument();
  });

  test("says that the jobs and the results could not be loaded", async () => {
    stubApi({ jobs: () => jsonResponse(500, {}), revision: () => jsonResponse(503, {}) });
    renderPage();
    expect(await screen.findByText("Failed to load the index jobs")).toBeInTheDocument();
    expect(await screen.findByText("Failed to load the results")).toBeInTheDocument();
  });

  test.each([
    [false, undefined, "Indexing requested"],
    [true, undefined, "An index job is already open"],
    [true, 1, "The open index job is being cancelled. Ask again once it has ended."],
  ])("asks for an index (already open: %s, cancelled at %s)", async (coalesced, cancelRequestedAt, message) => {
    signInAsAdmin();
    const api = stubApi({ request: () => jsonResponse(202, { job: openJob({ cancelRequestedAt }), coalesced }) });
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Index now" }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ message })));
    expect(posted(api)).toEqual(["/api/v1/repositories/3/index-jobs"]);
  });

  test("says why an index could not be asked for", async () => {
    signInAsAdmin();
    stubApi({ request: () => jsonResponse(500, {}) });
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Index now" }));
    expect(await screen.findByText("Action failed (500)")).toBeInTheDocument();
  });

  test("cancels an open job", async () => {
    signInAsAdmin();
    const job = openJob();
    const api = stubApi({ repository: () => repositoryResponse({ latestJob: job }), jobs: () => [job] });
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Cancel index job 11" }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ message: "Cancellation requested" })));
    expect(posted(api)).toEqual(["/api/v1/index-jobs/11/cancel"]);
  });

  test.each([
    [409, "urn:aleph:problem:index-job-finished", "This job had already ended."],
    [404, undefined, "This job no longer exists."],
    [500, undefined, "Action failed (500)"],
  ])("says why a job could not be cancelled (%s)", async (status, type, message) => {
    signInAsAdmin();
    const job = openJob();
    stubApi({
      repository: () => repositoryResponse({ latestJob: job }),
      jobs: () => [job],
      cancel: () => jsonResponse(status, { type }),
    });
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Cancel index job 11" }));
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  test("reads again every five seconds while a job is open, and shows the new index when it ends", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let done = false;
    const api = stubApi({
      repository: () => (done ? INDEXED : repositoryResponse({ latestJob: openJob() })),
      jobs: () => [done ? indexJob() : openJob()],
    });
    renderPage();
    await notice("Reading the code");
    await screen.findByRole("table", { name: "Index jobs" });
    const jobCalls = () => api.mock.calls.filter(([url]) => url.includes("index-jobs?")).length;

    done = true;
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(await screen.findByRole("heading", { level: 3, name: "Indexed commit" })).toBeInTheDocument();
    expect(screen.queryByText("Reading the code")).not.toBeInTheDocument();

    const settled = jobCalls();
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(jobCalls()).toBe(settled);
  });

  test("notices a job that somebody else asked for", async () => {
    let jobs = [indexJob()];
    let repository = INDEXED;
    stubApi({ repository: () => repository, jobs: (url) => (url.includes("status=RUNNING") ? [openJob({ id: 12 })] : jobs) });
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("table", { name: "Index jobs" });
    expect(await screen.findByText("Succeeded")).toBeInTheDocument();

    repository = repositoryResponse({ currentRevision, latestJob: openJob({ id: 12 }) });
    jobs = [openJob({ id: 12 })];
    await user.click(screen.getByRole("combobox", { name: "Job status" }));
    await user.click(await screen.findByRole("option", { name: "Running" }));
    expect(await notice("Reading the code")).toBeInTheDocument();
  });

  test("says that a removed repository no longer exists", async () => {
    vi.stubGlobal("fetch", mockFetch([{ match: "/api/v1/repositories/3", respond: () => jsonResponse(404, { title: "Not Found" }) }]));
    renderPage();
    expect(await screen.findByText("This repository no longer exists.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to repositories" })).toHaveAttribute("href", "/repositories");
  });

  test("tags any other failure with its status", async () => {
    vi.stubGlobal("fetch", mockFetch([{ match: "/api/v1/repositories/3", respond: () => jsonResponse(500, {}) }]));
    renderPage();
    expect(await screen.findByText("Load failed (500)")).toBeInTheDocument();
  });

  test("an address that names no id goes to the list", () => {
    vi.stubGlobal("fetch", mockFetch([]));
    renderPage("/repositories/shop");
    expect(screen.getByText("the list")).toBeInTheDocument();
  });

  test("tells a screen reader of the notice's title, not of the progress that changes under it", async () => {
    const job = openJob({ filesTotal: 120 });
    stubApi({ repository: () => repositoryResponse({ latestJob: job }), jobs: () => [job] });
    renderPage();
    const running = await notice("Reading the code");
    expect(within(running).getByRole("status")).toHaveTextContent(/^Reading the code$/);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    const progress = within(running).getByRole("progressbar", { name: "Files read" });
    expect(progress.closest('[role="status"], [role="alert"], [aria-live]')).toBeNull();
  });

  test("does not read a repository again when no job of it is open", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const api = stubApi();
    renderPage();
    await screen.findByRole("heading", { level: 3, name: "Indexed commit" });
    const asked = repositoryReads(api);
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(repositoryReads(api)).toBe(asked);
  });

  test("stops asking for a repository that was removed while a job of it was open", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let removed = false;
    const job = openJob();
    const api = stubApi({
      repository: () => (removed ? jsonResponse(404, {}) : repositoryResponse({ latestJob: job })),
      jobs: () => [job],
    });
    renderPage();
    await notice("Reading the code");
    removed = true;
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(await screen.findByText("This repository no longer exists.")).toBeInTheDocument();
    const asked = repositoryReads(api);
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(repositoryReads(api)).toBe(asked);
  });

  test("reads the list of jobs again when the repository's last open job ends", async () => {
    let done = false;
    stubApi({
      repository: () => (done ? INDEXED : repositoryResponse({ latestJob: openJob() })),
      // The list shows nothing open, as under a status filter: only the repository knows that a job runs.
      jobs: () => (done ? [indexJob()] : []),
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderPage("/repositories/3", client);
    await notice("Reading the code");
    const jobs = await screen.findByRole("table", { name: "Index jobs" });
    expect(await within(jobs).findByText("No index job yet.")).toBeInTheDocument();

    done = true;
    await act(() => client.invalidateQueries({ queryKey: ["repositories"] }));
    expect(await within(jobs).findByText("Succeeded")).toBeInTheDocument();
  });
});

describe("Where a repository's source is shown", () => {
  afterEach(() => vi.unstubAllGlobals());

  const SHA = currentRevision.commit.id;
  const fact = () => screen.getByText("Source links", { selector: "dt" }).nextElementSibling as HTMLElement;
  const at = (control: RepositoryResponse["sourceControl"]) => repositoryResponse({ ...INDEXED, sourceControl: control });
  /** An origin written as an SSH alias, whose family Aleph cannot know. */
  const ALIAS = "https://work-git/team/shop";
  const UNKNOWN = at({ choice: "DETECTED", url: ALIAS, detectedUrl: ALIAS });

  const puts = (api: ReturnType<typeof stubApi>) =>
    api.mock.calls.filter(([, init]) => init?.method === "PUT").map(([url, init]) => [url, JSON.parse(init!.body as string)]);

  async function openDialog() {
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Source links" }));
    return { user, dialog: await screen.findByRole("dialog", { name: "Source links" }) };
  }

  test("leads from the commit that was read, and from the one the earlier results come from", async () => {
    signInAsUser();
    stubApi({ repository: () => repositoryResponse({ currentRevision, latestJob: openJob(), sourceControl }) });
    renderPage();
    await screen.findByRole("heading", { level: 3, name: "Indexed commit" });

    const href = `https://github.com/acme/shop/commit/${SHA}`;
    const running = await notice("Reading the code");
    expect(running).toHaveTextContent("Results come from the earlier index of commit 0123456789, made ");
    for (const place of [running, section("Indexed commit")]) {
      expect(within(place).getByRole("link", { name: "Open commit 0123456789 in github.com/acme/shop" })).toHaveAttribute("href", href);
    }
  });

  test.each<[string, RepositoryResponse["sourceControl"], string]>([
    ["an address detected on a known host", sourceControl, "https://github.com/acme/shopGitHub, detected from the origin remote"],
    [
      "an address an administrator set",
      { choice: "SET", url: "https://git.example.com/a/b", host: "GITEA" },
      "https://git.example.com/a/bGitea or Forgejo, set by an administrator",
    ],
    [
      "a detected address of an unknown family",
      { choice: "DETECTED", url: ALIAS, detectedUrl: ALIAS },
      `${ALIAS}Detected from the origin remote. The kind of hosting is unknown, so there are no links.`,
    ],
    ["no address", { choice: "DETECTED" }, "No address detected"],
    ["links switched off", { choice: "NONE", detectedUrl: ALIAS }, "Switched off"],
  ])("says of %s what counts and where it came from, to every user", async (_, control, words) => {
    signInAsUser();
    stubApi({ repository: () => at(control) });
    renderPage();
    await screen.findByRole("heading", { level: 2, name: "Shop" });

    expect(fact()).toHaveTextContent(words);
    expect(screen.queryByRole("button", { name: "Source links" })).not.toBeInTheDocument();
  });

  test("starts another address from a detected one of an unknown family, for the administrator to say the kind", async () => {
    signInAsAdmin();
    const toast = vi.spyOn(notifications, "show").mockReturnValue("id");
    let repository = UNKNOWN;
    const api = stubApi({
      repository: () => repository,
      save: () => {
        repository = at({ choice: "SET", url: ALIAS, host: "GITLAB", detectedUrl: ALIAS });
        return new Response(null, { status: 204 });
      },
    });
    renderPage();
    const { user, dialog } = await openDialog();

    expect(dialog).toHaveTextContent(`Detected at the last index${ALIAS}The kind of hosting is unknown`);
    expect(dialog).toHaveTextContent("Aleph does not know what kind of hosting this is");
    expect(within(dialog).getByRole("radio", { name: "To the detected address" })).toBeChecked();
    expect(within(dialog).queryByRole("textbox", { name: /Address/ })).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole("radio", { name: "To another address" }));
    expect(within(dialog).getByRole("textbox", { name: /Address/ })).toHaveValue(ALIAS);
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByRole("combobox", { name: /Kind of hosting/ })).toHaveAccessibleDescription(
      "Choose the kind of hosting",
    );
    expect(puts(api)).toEqual([]);

    await user.click(within(dialog).getByRole("combobox", { name: /Kind of hosting/ }));
    await user.click(screen.getByRole("option", { name: "GitLab" }));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(puts(api)).toEqual([["/api/v1/repositories/3/source-control", { choice: "SET", url: ALIAS, host: "GITLAB" }]]);
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ message: "Source links saved" }));
    await waitFor(() => expect(fact()).toHaveTextContent(`${ALIAS}GitLab, set by an administrator`));
    expect(
      within(section("Indexed commit")).getByRole("link", { name: "Open commit 0123456789 in work-git/team/shop" }),
    ).toHaveAttribute("href", `${ALIAS}/-/commit/${SHA}`);
    toast.mockRestore();
  });

  test("keeps the dialog on a refusal and says why, and sends a choice without its pair", async () => {
    signInAsAdmin();
    vi.spyOn(notifications, "show").mockReturnValue("id");
    let status = 400;
    const api = stubApi({
      repository: () => at({ choice: "SET", url: "https://git.example.com/a/b", host: "GITHUB", detectedUrl: ALIAS }),
      save: () => (status === 204 ? new Response(null, { status }) : jsonResponse(status, { title: "Refused" })),
    });
    renderPage();
    const { user, dialog } = await openDialog();
    const address = () => within(dialog).getByRole("textbox", { name: /Address/ });
    const save = () => user.click(within(dialog).getByRole("button", { name: "Save" }));
    // What was detected stays in sight beside another choice.
    expect(dialog).toHaveTextContent(ALIAS);

    await user.clear(address());
    await save();
    expect(address()).toHaveAccessibleDescription(/Enter the address/);
    expect(puts(api)).toEqual([]);

    await user.click(address());
    await user.paste("  https://me:secret@git.example.com/a/b ");
    await save();
    await waitFor(() => expect(address()).toHaveAccessibleDescription(/This address cannot be used\./));
    expect(puts(api).at(-1)![1]).toEqual({
      choice: "SET",
      url: "https://me:secret@git.example.com/a/b",
      host: "GITHUB",
    });

    status = 500;
    await save();
    expect(await within(dialog).findByText("Save failed (500)")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("radio", { name: "Nowhere: show no links" }));
    status = 404;
    await save();
    expect(await within(dialog).findByText("This repository no longer exists.")).toBeInTheDocument();
    expect(puts(api).at(-1)![1]).toEqual({ choice: "NONE" });

    status = 204;
    await save();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  test.each<[string, RepositoryResponse["sourceControl"]]>([
    ["set to another address", { choice: "SET", url: "https://git.example.com/a/b", host: "GITHUB", detectedUrl: ALIAS }],
    ["switched off", { choice: "NONE", detectedUrl: ALIAS }],
  ])("does not say that there are no links for an unknown family once they are %s", async (_, control) => {
    signInAsAdmin();
    stubApi({ repository: () => at(control) });
    renderPage();
    const { dialog } = await openDialog();

    expect(dialog).toHaveTextContent("The kind of hosting is unknown");
    expect(dialog).not.toHaveTextContent("Aleph does not know what kind of hosting this is");
  });

  test.each([
    ["en", "Source links", "To another address", /^Address/, "Links will lead to", "This address was read from the repository. Check the host before you save."],
    ["pl", "Linki do kodu", "Na inny adres", /^Adres/, "Linki będą prowadzić do", "Ten adres odczytano z repozytorium. Przed zapisaniem sprawdź host."],
  ])("says before saving which host the links will lead to, and that the address is the repository's, in %s", async (language, title, another, field, leads, check) => {
    signInAsAdmin();
    await i18n.changeLanguage(language);
    stubApi({ repository: () => UNKNOWN });
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: title }));
    const dialog = await screen.findByRole("dialog", { name: title });
    await user.click(within(dialog).getByRole("radio", { name: another }));
    const address = within(dialog).getByRole("textbox", { name: field });

    expect(address).toHaveValue(ALIAS);
    expect(address).toHaveAccessibleDescription(new RegExp(`${leads} work-git`));
    expect(address).toHaveAccessibleDescription(new RegExp(check.replaceAll(".", "\\.")));

    // As a browser reads it, which is not as it may look.
    await user.clear(address);
    await user.paste("https://github.com@evil.example/a");
    expect(address).toHaveAccessibleDescription(new RegExp(`${leads} evil\\.example`));
    expect(dialog).not.toHaveTextContent(check);

    await user.clear(address);
    await user.paste("evil.example");
    expect(dialog).not.toHaveTextContent(leads);
  });

  test("holds the choice and the fields still while a save is on its way", async () => {
    signInAsAdmin();
    let answer: (response: Response) => void = () => {};
    stubApi({
      repository: () => at({ choice: "SET", url: "https://git.example.com/a/b", host: "GITHUB" }),
      save: () => new Promise<Response>((resolve) => (answer = resolve)),
    });
    renderPage();
    const { user, dialog } = await openDialog();
    const fields = () => [
      ...within(dialog).getAllByRole("radio"),
      within(dialog).getByRole("textbox", { name: /Address/ }),
      within(dialog).getByRole("combobox", { name: /Kind of hosting/ }),
    ];
    for (const field of fields()) expect(field).toBeEnabled();

    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    for (const field of fields()) expect(field).toBeDisabled();

    // A refusal gives them back, with the reason on the field it is about.
    answer(jsonResponse(400, { title: "Refused" }));
    await waitFor(() => expect(within(dialog).getByRole("textbox", { name: /Address/ })).toBeEnabled());
    for (const field of fields()) expect(field).toBeEnabled();
    expect(within(dialog).getByRole("textbox", { name: /Address/ })).toHaveAccessibleDescription(/cannot be used/);
  });

  test("says in Polish that an administrator set the address", async () => {
    signInAsUser();
    await i18n.changeLanguage("pl");
    stubApi({ repository: () => at({ choice: "SET", url: "https://git.example.com/a/b", host: "GITEA" }) });
    renderPage();

    expect(await screen.findByText("Gitea lub Forgejo, ustawiony przez administratora/administratorkę")).toBeInTheDocument();
  });
});
