import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { QueryClient } from "@tanstack/react-query";
import { notifications, Notifications } from "@mantine/notifications";
import type { ElementDetail, ElementSummary } from "../api/elements";
import type { RepositoryResponse } from "../api/repositories";
import {
  currentRevision,
  elementDetail,
  elementSummary,
  indexJob,
  kindList,
  repositoryResponse,
  revisionResponse,
  sourceControl,
} from "../test/fixtures";
import i18n from "../i18n";
import { jsonResponse, mockFetch } from "../test/http";
import { act, cleanup, renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsUser } from "../test/session";
import RepositoryElement from "./RepositoryElement";

const NEWER = "fedcba9876543210fedcba9876543210fedcba98";
const INDEXED = repositoryResponse({ currentRevision, latestJob: indexJob(), sourceControl });
const REINDEXED: RepositoryResponse = {
  ...INDEXED,
  currentRevision: { ...currentRevision, id: 6, commit: { ...currentRevision.commit, id: NEWER } },
};

const PATH = "src/main/kotlin/shop/cart/Cart.kt";
const FILE_KEY = `file:${PATH}`;
const CART = elementDetail({ fileKey: FILE_KEY });
const ref = ({ id, name, qualifiedName, kind, category, external }: ElementSummary) => ({
  id,
  name,
  qualifiedName,
  kind,
  category,
  external,
});
const PACKAGE = elementDetail({
  id: 2,
  name: "cart",
  qualifiedName: "shop.cart",
  kind: "jvm.package",
  category: "NAMESPACE",
  key: "jvm.package:jvm.set:/src/main|shop.cart",
  path: undefined,
  lineStart: undefined,
  lineEnd: undefined,
  signature: undefined,
  ancestors: [],
});
const FILE_CHILD = elementSummary({ id: 9, name: "Cart.kt", qualifiedName: PATH, category: "FILE", kind: "kotlin.file", path: PATH });

const page = <T,>(items: T[], total = items.length) => ({ items, page: 1, pageSize: 20, total });
const dependencyPage = <T,>(items: T[], total = items.length, external = 0) => ({ ...page(items, total), leftOut: { external } });

interface Answers {
  repository?: () => RepositoryResponse | Response | Promise<Response>;
  locate?: (revisionId: number, body: { key: string; fileKey?: string }) => unknown;
  element?: (revisionId: number, id: number) => ElementDetail | Response | undefined;
  children?: (url: string) => unknown;
}

const found = (_: number, body: { key: string }) => ({ element: ref(body.key === PACKAGE.key ? PACKAGE : CART) });

function stubApi(answers: Answers = {}) {
  // A promise is an answer that is still on its way.
  const answered = (value: unknown) =>
    value instanceof Response || value instanceof Promise ? value : jsonResponse(200, value);
  const revisionOf = (url: string) => Number(url.split("/")[4]);
  const api = mockFetch([
    { match: "/api/v1/repositories/3", respond: () => answered(answers.repository?.() ?? INDEXED) },
    { match: "/api/v1/repositories/4", respond: () => jsonResponse(404, {}) },
    { match: /\/api\/v1\/revisions\/\d+$/, respond: (url) => jsonResponse(200, revisionResponse({ id: revisionOf(url) })) },
    { match: "/api/v1/kinds", respond: () => jsonResponse(200, kindList) },
    {
      method: "POST",
      match: /\/elements\/locate$/,
      respond: (url, init) => answered((answers.locate ?? found)(revisionOf(url), JSON.parse(String(init?.body)))),
    },
    {
      match: /\/api\/v1\/revisions\/\d+\/elements\/\d+$/,
      respond: (url) => {
        const id = Number(url.split("/").at(-1));
        const given = answers.element?.(revisionOf(url), id);
        return answered(given ?? (id === 2 ? PACKAGE : CART));
      },
    },
    { match: /\/elements\?/, respond: (url) => answered(answers.children?.(url) ?? page([])) },
    { match: /\/dependencies\?/, respond: () => jsonResponse(200, dependencyPage([])) },
  ]);
  vi.stubGlobal("fetch", api);
  return api;
}

type Api = ReturnType<typeof stubApi>;
const asked = (api: Api) => api.mock.calls.map(([url]) => url);
const locatedBodies = (api: Api) =>
  api.mock.calls.filter(([url]) => url.endsWith("/locate")).map(([, init]) => JSON.parse(String(init?.body)));

/** Where the router is, and the browser's Back and Forward. */
function Address() {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output aria-label="address">{pathname + search + hash}</output>
      <button onClick={() => void navigate("/repositories/3/element?revision=5&id=7")}>open</button>
      <button onClick={() => void navigate(-1)}>back</button>
      <button onClick={() => void navigate(1)}>forward</button>
    </>
  );
}

const lasting = (parts: Record<string, string>) => `/repositories/3/element#${new URLSearchParams(parts)}`;
const CART_ADDRESS = lasting({ key: "type:Cart", in: FILE_KEY, name: "shop.cart.Cart" });

function renderPage(route: string = CART_ADDRESS, queryClient?: QueryClient) {
  return renderWithProviders(
    <>
      <Notifications />
      <Routes>
        <Route path="/repositories/:id/element" element={<RepositoryElement />} />
        <Route path="*" element={<p>another page</p>} />
      </Routes>
      <Address />
    </>,
    { route, queryClient },
  );
}

const address = () => screen.getByRole("status", { name: "address" }).textContent;
const heading = (name: string) => screen.findByRole("heading", { level: 2, name });
const linkTo = (place: string) => `Open ${place} in github.com/acme/shop`;
const at = (commit: string, path: string) => `https://github.com/acme/shop/blob/${commit}/${path}`;

describe("The page of one element", () => {
  beforeEach(() => signInAsUser());

  afterEach(() => {
    cleanup();
    notifications.clean();
    vi.unstubAllGlobals();
    return i18n.changeLanguage("en");
  });

  test("finds the element of a lasting address by its keys, names it and gives it the focus", async () => {
    const api = stubApi();
    renderPage();
    const title = await heading("Cart");

    expect(locatedBodies(api)).toEqual([{ key: "type:Cart", fileKey: FILE_KEY }]);
    expect(title).toHaveFocus();
    expect(document.title).toBe("Cart · Aleph");
    // The repository is the way back, not the page's subject.
    expect(screen.getByRole("link", { name: "Shop" })).toHaveAttribute("href", "/repositories/3");
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(1);
    // Beside the name, and again where the element is said to be written.
    const links = await screen.findAllByRole("link", { name: linkTo(`${PATH}:12-30`) });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toHaveAttribute("href", `${at(currentRevision.commit.id, PATH)}#L12-L30`);
    // What the panel has in tabs stands in view here.
    expect(screen.getByRole("heading", { level: 3, name: "Contains" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 3, name: "Measures" })).toBeInTheDocument();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Depends on", "Used by", "Unresolved"]);
  });

  test("replaces the address of a link within Aleph with the lasting one, without a step in the history", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderPage("/before");
    await user.click(screen.getByRole("button", { name: "open" }));
    await heading("Cart");
    await waitFor(() => expect(address()).toBe(CART_ADDRESS));
    // Found by its id, so nothing has to be read again to show it under the other address.
    expect(asked(api).filter((url) => url.endsWith("/elements/7"))).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 2 })).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "back" }));
    expect(address()).toBe("/before");
  });

  test("leaves `in` out for what is written in no file", async () => {
    stubApi();
    renderPage("/repositories/3/element?revision=5&id=2");
    await heading("cart");
    await waitFor(() => expect(address()).toBe(lasting({ key: PACKAGE.key, name: "shop.cart" })));
    // A package is written in no file, so nothing leads to the source control.
    expect(screen.queryByRole("link", { name: /^Open src/ })).not.toBeInTheDocument();
  });

  test("lists what it holds as links to their pages, a file with its way to the source, a page at a time", async () => {
    const api = stubApi({
      children: (url) => (url.includes("page=2") ? page([elementSummary({ id: 30, name: "Last" })], 21) : page([FILE_CHILD], 21)),
    });
    const user = userEvent.setup();
    renderPage(lasting({ key: PACKAGE.key }));
    const contains = await screen.findByRole("list", { name: "Contains" });

    expect(within(contains).getByRole("link", { name: "Cart.kt" })).toHaveAttribute(
      "href",
      "/repositories/3/element?revision=5&id=9",
    );
    expect(within(contains).getByRole("link", { name: linkTo(PATH) })).toHaveAttribute(
      "href",
      at(currentRevision.commit.id, PATH),
    );
    expect(asked(api).some((url) => url.includes("parentId=2&page=1&pageSize=20&sort=name"))).toBe(true);
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(await within(contains).findByRole("link", { name: "Last" })).toBeInTheDocument();
  });

  test("leads from where it is written to the page of that file", async () => {
    const file = elementDetail({ id: 9, name: "Cart.kt", qualifiedName: PATH, category: "FILE", kind: "kotlin.file", key: FILE_KEY, ancestors: [] });
    const cart = { ...CART, ancestors: [...CART.ancestors, ref(FILE_CHILD)] };
    stubApi({ element: (_, id) => (id === 9 ? file : id === 7 ? cart : undefined) });
    const user = userEvent.setup();
    renderPage();
    await heading("Cart");

    const written = within(screen.getByText("Written in").nextElementSibling as HTMLElement);
    const path = written.getByRole("link", { name: /Cart\.kt ?:12-30$/ });
    expect(path).toHaveAttribute("href", "/repositories/3/element?revision=5&id=9");
    expect(written.getByRole("link", { name: linkTo(`${PATH}:12-30`) })).toHaveAttribute("href", `${at(currentRevision.commit.id, PATH)}#L12-L30`);

    await user.click(path);
    expect(await heading("Cart.kt")).toHaveFocus();
  });

  test("leads up by its breadcrumbs, and Back and Forward bring the pages again with their headings in focus", async () => {
    stubApi();
    const user = userEvent.setup();
    renderPage();
    await heading("Cart");

    const around = screen.getByRole("navigation", { name: "Declared inside" });
    await user.click(within(around).getByRole("link", { name: "cart" }));
    expect(await heading("cart")).toHaveFocus();
    expect(document.title).toBe("cart · Aleph");
    await waitFor(() => expect(address()).toBe(lasting({ key: PACKAGE.key, name: "shop.cart" })));

    await user.click(screen.getByRole("button", { name: "back" }));
    expect(await heading("Cart")).toHaveFocus();
    expect(address()).toBe(CART_ADDRESS);

    await user.click(screen.getByRole("button", { name: "forward" }));
    expect(await heading("cart")).toHaveFocus();
  });

  test("says in the lasting address that libraries are shown, and copies it so", async () => {
    localStorage.setItem("aleph.viewSettings.shown.external", "true");
    stubApi();
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, "writeText");
    renderPage("/repositories/3/element?revision=5&id=7");
    const shared = CART_ADDRESS.replace("element#", "element?external=on#");

    await waitFor(() => expect(address()).toBe(shared));
    await user.click(await screen.findByRole("button", { name: "Copy link" }));
    expect(write).toHaveBeenCalledWith(`${window.location.origin}${shared}`);

    await user.click(await screen.findByRole("switch", { name: "Libraries" }));
    await waitFor(() => expect(address()).toBe(CART_ADDRESS));
  });

  // Both moves are then made in one pass, and the lasting address has to be the one that holds.
  test("reaches the lasting address also where the element is read already and libraries are shown", async () => {
    localStorage.setItem("aleph.viewSettings.shown.external", "true");
    stubApi();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(["repositories", "one", 3], INDEXED);
    queryClient.setQueryData(["revisions", 5, "elements", 7], CART);
    renderPage("/repositories/3/element?revision=5&id=7", queryClient);

    await waitFor(() => expect(address()).toBe(CART_ADDRESS.replace("element#", "element?external=on#")));
  });

  test("copies the lasting address, and says so", async () => {
    stubApi();
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, "writeText");
    renderPage("/repositories/3/element?revision=5&id=7");
    await user.click(await screen.findByRole("button", { name: "Copy link" }));

    expect(write).toHaveBeenCalledWith(`${window.location.origin}${CART_ADDRESS}`);
    expect(await screen.findByText("Link copied")).toBeInTheDocument();
  });

  test("says nothing where the browser refuses to write to the clipboard", async () => {
    stubApi();
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("refused"));
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Copy link" }));

    expect(write).toHaveBeenCalledOnce();
    expect(screen.queryByText("Link copied")).not.toBeInTheDocument();
  });

  test("has no copy button where there is no clipboard to write to", async () => {
    stubApi();
    const none = vi.spyOn(navigator, "clipboard", "get").mockReturnValue(undefined as unknown as Clipboard);
    renderPage();
    await heading("Cart");
    expect(screen.queryByRole("button", { name: "Copy link" })).not.toBeInTheDocument();
    none.mockRestore();
  });

  test("shows an element declared outside the repository without a way to a source", async () => {
    stubApi({
      element: () =>
        elementDetail({ external: true, path: undefined, fileKey: undefined, ancestors: [], name: "Int" }),
      locate: () => ({ element: ref(CART) }),
    });
    renderPage(lasting({ key: "jvm.external-type:kotlin.Int", name: "kotlin.Int" }));
    await heading("Int");
    expect(screen.getByText("Elements declared outside the repository are not measured.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Open (?!the)/ })).not.toBeInTheDocument();
  });

  test("says that an element is not in the index, with the way to its file and to a search for it", async () => {
    stubApi({ locate: () => ({ file: ref(FILE_CHILD) }) });
    renderPage(lasting({ key: "type:Cart|callable:gone()", in: FILE_KEY, name: "shop.cart.Cart.gone" }));
    const title = await heading("shop.cart.Cart.gone");

    expect(title).toHaveFocus();
    expect(document.title).toBe("shop.cart.Cart.gone · Aleph");
    // Once its file is known to have been read as a whole.
    const said = await screen.findByText(/has no element at this address/);
    expect(said).toHaveTextContent(/removed, renamed or moved, or its parameters changed/);
    expect(said).toHaveTextContent(currentRevision.commit.id.slice(0, 7));
    expect(said).toHaveTextContent(/2026/);
    expect(screen.getByRole("link", { name: "Open the page of its file, Cart.kt" })).toHaveAttribute(
      "href",
      "/repositories/3/element?revision=5&id=9",
    );
    expect(screen.getByRole("link", { name: "Search the element list for “gone”" })).toHaveAttribute(
      "href",
      "/repositories/3/elements?q=gone",
    );
    // It is told, not reported as a failure.
    expect(screen.getByRole("alert")).toHaveTextContent("Not in the current index");
    expect(screen.queryByRole("button", { name: "Copy link" })).not.toBeInTheDocument();
  });

  test("shows the name in an address as text, and offers only the list where the file is gone too", async () => {
    stubApi({ locate: () => ({}) });
    renderPage(lasting({ key: "k", name: "<img src=x>\u202E" }));
    const title = await screen.findByRole("heading", { level: 2, name: /img/ });
    expect(title).toHaveTextContent("<img src=x>\\u202E");
    expect(document.querySelector("img[src='x']")).toBeNull();
    expect(screen.queryByRole("link", { name: /^Open the page of its file/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Search the element list/ })).toBeInTheDocument();
  });

  test("says that it is gone without a name in the address too", async () => {
    stubApi({ locate: () => ({}) });
    renderPage(lasting({ key: "k" }));
    expect(await heading("Not in the current index")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the element list" })).toHaveAttribute("href", "/repositories/3/elements");
  });

  test.each([
    ["SKIPPED", "Its file was not read in that index, so the element may still be in it."],
    ["SYNTAX_ERRORS", "Its file was read only in part, as the parser could not take all of it, so the element may still be in it."],
  ] as const)("names no change to the code as the cause where the file is %s", async (fileStatus, why) => {
    stubApi({
      locate: () => ({ file: ref(FILE_CHILD) }),
      element: () => elementDetail({ id: 9, name: "Cart.kt", qualifiedName: PATH, category: "FILE", kind: "kotlin.file", key: FILE_KEY, fileStatus }),
    });
    renderPage(lasting({ key: "type:Cart", in: FILE_KEY, name: "shop.cart.Cart" }));
    const said = await screen.findByText(/has no element at this address/);
    expect(said).toHaveTextContent(why);
    expect(said).not.toHaveTextContent(/removed, renamed or moved/);
    expect(screen.getByRole("link", { name: "Open the page of its file, Cart.kt" })).toBeInTheDocument();
  });

  test.each([
    ["an id of an earlier index", "/repositories/3/element?revision=4&id=7", /made from an earlier index/],
    ["an id the index has no element for", "/repositories/3/element?revision=5&id=99", /no element with this number/],
  ])("keeps saying what it said while the repository is read again, for %s", async (_, route, message) => {
    let polled = false;
    stubApi({
      repository: () => (polled ? new Promise<Response>(() => {}) : INDEXED),
      element: () => jsonResponse(404, {}),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderPage(route, queryClient);
    const said = await screen.findByText(message);
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    const title = screen.getByRole("heading", { level: 2, name: "Element" });
    expect(title).toHaveFocus();

    // As a poll does while an index job is open.
    polled = true;
    await act(async () => {
      void queryClient.refetchQueries({ queryKey: ["repositories"] });
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(queryClient.isFetching({ queryKey: ["repositories"] })).toBe(1);
    expect(said).toBeInTheDocument();
    expect(title).toHaveFocus();
  });

  test("does not call a link stale before the repository has answered, as what was read before may be behind it", async () => {
    let answer: (response: Response) => void = () => {};
    stubApi({ repository: () => new Promise<Response>((resolve) => (answer = resolve)) });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(["repositories", "one", 3], INDEXED);
    renderPage("/repositories/3/element?revision=6&id=7", queryClient);
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(screen.queryByText(/made from an earlier index/)).not.toBeInTheDocument();

    await act(async () => answer(jsonResponse(200, REINDEXED)));
    expect(await heading("Cart")).toBeInTheDocument();
  });

  test("finds the element again in a newer index, and links only what was read of it to its commit", async () => {
    let repository = INDEXED;
    let answer: (response: Response) => void = () => {};
    const api = stubApi({
      repository: () => repository,
      locate: (revisionId, body) =>
        revisionId === 6 ? new Promise<Response>((resolve) => (answer = resolve)) : found(revisionId, body),
      element: (revisionId) => (revisionId === 6 ? { ...CART, id: 40, lineStart: 14, lineEnd: 32 } : CART),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderPage(CART_ADDRESS, queryClient);
    await heading("Cart");
    repository = REINDEXED;
    await act(() => queryClient.invalidateQueries({ queryKey: ["repositories"] }));

    // Nothing of the earlier revision stands while the newer commit is the one the links would take.
    await waitFor(() => expect(screen.queryByRole("heading", { level: 2 })).not.toBeInTheDocument());
    expect(screen.queryByRole("link", { name: /^Open src/ })).not.toBeInTheDocument();
    await act(async () => answer(jsonResponse(200, { element: { ...ref(CART), id: 40 } })));

    expect(await heading("Cart")).toHaveFocus();
    for (const link of await screen.findAllByRole("link", { name: linkTo(`${PATH}:14-32`) })) {
      expect(link).toHaveAttribute("href", `${at(NEWER, PATH)}#L14-L32`);
    }
    expect(asked(api)).toContain("/api/v1/revisions/6/elements/40");
    expect(address()).toBe(CART_ADDRESS);
  });

  test("says that it is gone where the newer index has it no more", async () => {
    let repository = INDEXED;
    stubApi({
      repository: () => repository,
      locate: (revisionId, body) => (revisionId === 6 ? {} : found(revisionId, body)),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderPage(CART_ADDRESS, queryClient);
    await heading("Cart");
    repository = REINDEXED;
    await act(() => queryClient.invalidateQueries({ queryKey: ["repositories"] }));

    expect(await screen.findByText(/has no element at this address/)).toHaveTextContent(NEWER.slice(0, 7));
  });

  test("asks which revision is current where the one it reads is gone", async () => {
    let repository = INDEXED;
    stubApi({
      repository: () => repository,
      locate: (revisionId, body) => {
        if (revisionId === 6) return found(revisionId, body);
        repository = REINDEXED;
        return jsonResponse(404, {});
      },
    });
    renderPage();
    expect(await heading("Cart")).toBeInTheDocument();
  });

  test.each([
    ["/repositories/3/element", "This address names no element. It may be cut short or mistyped."],
    ["/repositories/3/element?revision=5&id=seven", "This address names no element. It may be cut short or mistyped."],
    ["/repositories/3/element?revision=4&id=7", "This link was made from an earlier index, and every index numbers the elements anew. Find the element in the element list."],
  ])("says why %s shows no element", async (route, message) => {
    const api = stubApi();
    renderPage(route);
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the element list" })).toHaveAttribute("href", "/repositories/3/elements");
    // An id of another revision is never asked of this one.
    expect(asked(api).filter((url) => url.includes("/elements"))).toEqual([]);
  });

  test("says that the current index has no element of an id, and that the server refused the keys", async () => {
    stubApi({ element: () => jsonResponse(404, {}) });
    renderPage("/repositories/3/element?revision=5&id=99");
    expect(await screen.findByText(/no element with this number/)).toBeInTheDocument();
    cleanup();

    stubApi({ locate: () => jsonResponse(400, {}) });
    renderPage(lasting({ key: "x".repeat(800) }));
    expect(await screen.findByText(/This address names no element/)).toBeInTheDocument();
  });

  test("says that there is no index to look in, under the name the address says", async () => {
    const api = stubApi({ repository: () => repositoryResponse() });
    renderPage();
    expect(await heading("shop.cart.Cart")).toBeInTheDocument();
    expect(screen.getByText(/so there is nothing to show of this element/)).toBeInTheDocument();
    expect(asked(api).filter((url) => url.includes("/revisions"))).toEqual([]);
  });

  test("says in Polish that there is nothing to show of the element yet", async () => {
    await i18n.changeLanguage("pl");
    stubApi({ repository: () => repositoryResponse() });
    renderPage();
    expect(await screen.findByText("To repozytorium nie ma jeszcze indeksu, więc nie ma czego pokazać o tym elemencie.")).toBeInTheDocument();
  });

  test("says that the repository is not there", async () => {
    stubApi();
    renderPage("/repositories/4/element#key=k");
    expect(await screen.findByText("This repository no longer exists.")).toBeInTheDocument();
  });

  test("says that the element could not be read", async () => {
    stubApi({ element: () => jsonResponse(500, {}) });
    renderPage();
    expect(await screen.findByText("Load failed (500)")).toBeInTheDocument();
  });

  test("leaves libraries out of what it depends on until they are asked for", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderPage();
    const dependencies = () => asked(api).filter((url) => url.includes("/dependencies?"));

    const control = await screen.findByRole("switch", { name: "Libraries" });
    await waitFor(() => expect(dependencies().at(-1)).toContain("external=false"));
    await user.click(control);

    await waitFor(() => expect(dependencies().at(-1)).not.toContain("external"));
  });

  test("leads from a name in a list to that element's page", async () => {
    const api = stubApi();
    const implementation = api.getMockImplementation()!;
    api.mockImplementation(async (url, init) =>
      url.includes("/elements/7/dependencies")
        ? jsonResponse(200, dependencyPage([{ element: ref(PACKAGE), counts: [], totals: { exact: 0, container: 0, candidate: 0 } }]))
        : implementation(url, init),
    );
    const user = userEvent.setup();
    renderPage();
    const list = await screen.findByRole("list", { name: "Depends on" });
    await user.click(within(list).getByRole("link", { name: "cart" }));
    expect(await heading("cart")).toHaveFocus();
  });
});

describe("the page of an element in a period", () => {
  beforeEach(() => signInAsUser());
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  const inPeriod = `/repositories/3/element?last=30d#${new URLSearchParams({ key: "type:Cart", in: FILE_KEY })}`;

  /** The stub above takes no query on the element itself, which a period adds. */
  function stubInPeriod(element: () => Response) {
    const api = mockFetch([
      { match: "/api/v1/repositories/3", respond: () => jsonResponse(200, INDEXED) },
      { match: /\/api\/v1\/revisions\/\d+$/, respond: () => jsonResponse(200, revisionResponse({})) },
      { match: "/api/v1/kinds", respond: () => jsonResponse(200, kindList) },
      { method: "POST", match: /\/locate$/, respond: () => jsonResponse(200, found(5, { key: "type:Cart" })) },
      { match: /\/elements\/7\?last=30d$/, respond: element },
      { match: /\/elements\?/, respond: () => jsonResponse(200, page([])) },
      { match: /\/dependencies\?/, respond: () => jsonResponse(200, dependencyPage([])) },
    ]);
    vi.stubGlobal("fetch", api);
    return api;
  }

  test("reads the element in the period, and keeps the period in the links of the pages", async () => {
    const api = stubInPeriod(() => jsonResponse(200, CART));
    renderPage(inPeriod);

    await screen.findByRole("heading", { level: 2, name: "Cart" });

    expect(api.mock.calls.map(([url]) => url)).toContain("/api/v1/revisions/5/elements/7?last=30d");
    expect(screen.getByRole("link", { name: "Elements" })).toHaveAttribute("href", "/repositories/3/elements?last=30d");
  });

  test("keeps the period and libraries through the rewrite to the lasting address, and copies it without the period", async () => {
    localStorage.setItem("aleph.viewSettings.shown.external", "true");
    stubInPeriod(() => jsonResponse(200, CART));
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, "writeText");
    renderPage("/repositories/3/element?revision=5&id=7&last=30d&external=on");
    const written = () => new URL(address()!, "http://x");

    await waitFor(() => expect(written().hash).toBe(new URL(CART_ADDRESS, "http://x").hash));
    await waitFor(() => expect(Object.fromEntries(written().searchParams)).toEqual({ last: "30d", external: "on" }));
    await user.click(await screen.findByRole("button", { name: "Copy link" }));

    expect(write).toHaveBeenCalledWith(`${window.location.origin}${CART_ADDRESS.replace("element#", "element?external=on#")}`);
  });

  test("says that the history is too large for the period, not that the address is wrong", async () => {
    stubInPeriod(() => jsonResponse(400, { type: "urn:aleph:problem:period-too-slow" }));
    renderPage(inPeriod);

    expect(
      await screen.findByText("This history is too large to count a period when asked. Choose the whole history."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/address/i, { selector: "[role=alert] *" })).not.toBeInTheDocument();
  });
});

describe("what the page of an element says without one, in a period", () => {
  beforeEach(() => signInAsUser());
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  test("keeps the period in the way to the list and to the repository", async () => {
    stubApi();
    renderPage("/repositories/3/element?last=30d");

    expect(await screen.findByRole("link", { name: "Open the element list" })).toHaveAttribute(
      "href",
      "/repositories/3/elements?last=30d",
    );
    expect(screen.getByRole("link", { name: INDEXED.name })).toHaveAttribute("href", "/repositories/3?last=30d");
  });

  test("keeps it in the search of the list, and reads the file of a gone element without it", async () => {
    // Whether the file was read is no number of the history, and a history too large to count refuses one with a period.
    const api = stubApi({
      locate: () => ({ file: ref(FILE_CHILD) }),
      element: () => elementDetail({ id: 9, name: "Cart.kt", category: "FILE", kind: "kotlin.file", fileStatus: "SKIPPED" }),
    });
    renderPage(`/repositories/3/element?last=30d#${new URLSearchParams({ key: "type:Cart", in: FILE_KEY, name: "shop.cart.Cart" })}`);

    const said = await screen.findByText(/has no element at this address/);
    await waitFor(() => expect(said).toHaveTextContent("Its file was not read in that index"));
    expect(asked(api)).toContain("/api/v1/revisions/5/elements/9");
    expect(screen.getByRole("link", { name: /^Search the element list/ })).toHaveAttribute(
      "href",
      "/repositories/3/elements?q=Cart&last=30d",
    );
  });
});
