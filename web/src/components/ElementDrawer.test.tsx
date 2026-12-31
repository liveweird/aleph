import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { QueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { currentRevision, elementDetail, elementSummary, kindList, revisionResponse } from "../test/fixtures";
import { jsonResponse, mockFetch } from "../test/http";
import { renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsUser } from "../test/session";
import { InElementPages, InSourceScope } from "../test/sourceScope";
import ElementDrawer from "./ElementDrawer";

const other = { id: 8, name: "Order", qualifiedName: "shop.Order", kind: "kotlin.class", category: "TYPE" as const, external: false };

const page = <T,>(items: T[], total = items.length) => ({ items, page: 1, pageSize: 20, total });
const dependencyPage = <T,>(items: T[], total = items.length, external = 0) => ({ ...page(items, total), leftOut: { external } });

interface Answers {
  kinds?: typeof kindList;
  element?: () => Response;
  revision?: Record<string, unknown>;
  dependencies?: (url: string) => unknown;
  unresolved?: unknown;
  children?: unknown;
}

function stubApi(answers: Answers = {}) {
  const api = mockFetch([
    { match: "/api/v1/kinds", respond: () => jsonResponse(200, answers.kinds ?? kindList) },
    { match: "/api/v1/revisions/5", respond: () => jsonResponse(200, revisionResponse(answers.revision)) },
    { match: /\/elements\/\d+\/dependencies\?/, respond: (url) => jsonResponse(200, { ...dependencyPage([]), ...(answers.dependencies?.(url) as object) }) },
    { match: "/api/v1/revisions/5/unresolved-references", respond: () => jsonResponse(200, answers.unresolved ?? page([])) },
    { match: "/api/v1/revisions/5/elements", respond: () => jsonResponse(200, answers.children ?? page([])) },
    { match: "/api/v1/revisions/5/elements/7", respond: answers.element ?? (() => jsonResponse(200, elementDetail())) },
    {
      match: "/api/v1/revisions/5/elements/8",
      respond: () => jsonResponse(200, elementDetail({ id: 8, name: "Order", qualifiedName: "shop.Order", ancestors: [] })),
    },
  ]);
  vi.stubGlobal("fetch", api);
  return api;
}

const urls = (api: ReturnType<typeof stubApi>) => api.mock.calls.map(([url]) => url);

const onClose = vi.fn();

function Page() {
  const [elementId, setElementId] = useState(7);
  return (
    <InElementPages>
      <ElementDrawer revisionId={5} elementId={elementId} onClose={onClose} onOpenElement={setElementId} />
    </InElementPages>
  );
}

const open = async (name = "Cart") => screen.findByRole("dialog", { name });

describe("Element drawer", () => {
  beforeEach(() => signInAsUser());

  afterEach(() => {
    onClose.mockReset();
    vi.unstubAllGlobals();
  });

  test("says what the element is and where it is written", async () => {
    stubApi();
    renderWithProviders(<Page />);
    const drawer = await open();

    expect(within(drawer).getByText("Qualified name").nextElementSibling).toHaveTextContent("shop.cart.Cart");
    expect(await within(drawer).findByText("Class")).toBeInTheDocument();
    expect(within(drawer).getByText("Written in").nextElementSibling).toHaveTextContent("src/main/kotlin/shop/cart/Cart.kt:12-30");
    expect(within(drawer).getByText("Public")).toBeInTheDocument();
    expect(within(drawer).getByText("Final")).toBeInTheDocument();
    expect(within(drawer).getByText("data")).toBeInTheDocument();
    expect(within(drawer).getByText("data class Cart(val id: Long)")).toBeInTheDocument();
    // Candidates stand beside the sure count and are not in it.
    const dependsOn = within(drawer).getByText("Depends on", { selector: "dt" }).nextElementSibling;
    expect(dependsOn).toHaveTextContent("5 +2 candidate");
    expect(within(drawer).getByText("Unresolved", { selector: "dt" }).nextElementSibling).toHaveTextContent("6");
    expect(within(drawer).queryByText(/dependencies are missing/)).not.toBeInTheDocument();
  });

  test("says that dependencies are missing where the file's references were not read, never that there are none", async () => {
    const none = { exact: 0, container: 0, candidate: 0 };
    const element = elementDetail({ referencesRead: false, dependsOn: none, usedBy: none, unresolved: 0, references: 0 });
    stubApi({
      element: () => jsonResponse(200, element),
      children: page([elementSummary({ id: 8, name: "Order", dependsOn: none, usedBy: none, referencesRead: false })]),
    });
    const user = userEvent.setup();
    renderWithProviders(<Page />);
    const drawer = await open();
    const fact = (term: string) => within(drawer).getByText(term, { selector: "dt" }).nextElementSibling;

    expect(within(drawer).getByText(/Its dependencies are missing/)).toBeInTheDocument();
    for (const term of ["Depends on", "Used by", "Unresolved", "References written inside"]) {
      expect(fact(term)).toHaveTextContent(/^not read$/);
    }
    expect(await within(drawer).findByText(/Not known: the references/)).toBeInTheDocument();
    expect(within(drawer).queryByText(/No dependency on anything outside/)).not.toBeInTheDocument();

    await user.click(within(drawer).getByRole("tab", { name: "Used by" }));
    expect(await within(drawer).findByText(/Not known: nothing was found to use it/)).toBeInTheDocument();
    expect(within(drawer).queryByText(/Nothing outside it was found/)).not.toBeInTheDocument();

    await user.click(within(drawer).getByRole("tab", { name: "Unresolved" }));
    expect(await within(drawer).findByText(/Not known: the references/)).toBeInTheDocument();
    expect(within(drawer).queryByText(/Nothing inside it stayed unresolved/)).not.toBeInTheDocument();

    await user.click(within(drawer).getByRole("tab", { name: "Contains" }));
    const contains = await within(drawer).findByRole("list", { name: "Contains" });
    expect(contains).toHaveTextContent("Depends on: not read");
    expect(contains).toHaveTextContent("Used by: not read");
  });

  test("says it of a package that holds only such files, and of each row of one that holds others too", async () => {
    const none = { exact: 0, container: 0, candidate: 0 };
    const pack = { kind: "jvm.package", category: "NAMESPACE" as const, dependsOn: none, usedBy: none, unresolved: 0 };
    const java = elementSummary({ id: 9, name: "Stock.java", dependsOn: none, usedBy: none, referencesRead: false });
    const kotlin = elementSummary({ id: 8, name: "Labels.kt", dependsOn: none, usedBy: none, referencesRead: true });
    const answer = { ...elementDetail(), ...pack, size: 4 };
    let element: unknown = { ...answer, referencesRead: false };
    stubApi({ element: () => jsonResponse(200, element), children: page([java, kotlin]) });
    const user = userEvent.setup();
    const { unmount } = renderWithProviders(<Page />);
    let drawer = await open();
    const fact = (term: string) => within(drawer).getByText(term, { selector: "dt" }).nextElementSibling;
    await waitFor(() => expect(fact("Used by")).toHaveTextContent(/^not read$/));
    expect(within(drawer).getByText(/Its dependencies are missing/)).toBeInTheDocument();
    unmount();

    element = { ...answer, referencesRead: true };
    renderWithProviders(<Page />);
    drawer = await open();
    expect(await within(drawer).findByText(/No dependency on anything outside/)).toBeInTheDocument();
    expect(fact("Used by")).toHaveTextContent(/^0$/);
    await user.click(within(drawer).getByRole("tab", { name: "Contains" }));
    const contains = await within(drawer).findByRole("list", { name: "Contains" });
    const rows = within(contains).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("Used by: not read");
    expect(rows[1]).toHaveTextContent("Used by: 0");
  });

  test("does not say that nothing uses an element whose use is followed only in part", async () => {
    const none = { exact: 0, container: 0, candidate: 0 };
    const setting = { kind: "appsettings.key", category: "VALUE" as const, dependsOn: none, usedBy: none, unresolved: 0 };
    // What the element uses is known and what uses it is not: its fan numbers leave that out.
    const fan = { fanOut: 0, possibleFanOut: 0 };
    stubApi({
      element: () =>
        jsonResponse(200, {
          ...elementDetail(),
          ...setting,
          referencesRead: true,
          measures: { fan: { ...fan, level: "MEMBER" } },
        }),
      children: page([elementSummary({ ...setting, id: 8, name: "app.name", measures: { fan } })]),
    });
    const user = userEvent.setup();
    renderWithProviders(<Page />);
    const drawer = await open();
    const fact = (term: string) => within(drawer).getByText(term, { selector: "dt" }).nextElementSibling;

    await waitFor(() => expect(fact("Used by")).toHaveTextContent(/^none found outside tests$/));
    expect(fact("Depends on")).toHaveTextContent(/^0$/);
    expect(within(drawer).queryByText(/dependencies are missing/)).not.toBeInTheDocument();

    await user.click(within(drawer).getByRole("tab", { name: "Used by" }));
    expect(await within(drawer).findByText(/No code outside tests that reads it was found/)).toBeInTheDocument();
    expect(within(drawer).queryByText(/Nothing outside it was found/)).not.toBeInTheDocument();

    await user.click(within(drawer).getByRole("tab", { name: "Contains" }));
    const contains = await within(drawer).findByRole("list", { name: "Contains" });
    expect(contains).toHaveTextContent("Used by: none found outside tests");
    expect(contains).toHaveTextContent("Depends on: 0");
  });

  test("still shows the numbers an element has when its file's references were not read", async () => {
    stubApi({ element: () => jsonResponse(200, elementDetail({ referencesRead: false })) });
    renderWithProviders(<Page />);
    const drawer = await open();
    expect(within(drawer).getByText("Depends on", { selector: "dt" }).nextElementSibling).toHaveTextContent("5 +2 candidate");
    expect(within(drawer).getByText("Unresolved", { selector: "dt" }).nextElementSibling).toHaveTextContent("6");
    expect(within(drawer).getByText(/Its dependencies are missing/)).toBeInTheDocument();
  });

  const CART_KT = "src/main/kotlin/shop/cart/Cart.kt";
  const holder = { id: 8, name: "Cart.kt", qualifiedName: CART_KT, kind: "kotlin.file", category: "FILE" as const, external: false };

  test("leads from where an element is written to the file's page, and from the icon to the lines", async () => {
    stubApi({ element: () => jsonResponse(200, elementDetail({ ancestors: [...elementDetail().ancestors, holder] })) });
    const user = userEvent.setup();
    renderWithProviders(
      <InSourceScope>
        <Page />
      </InSourceScope>,
    );
    const drawer = await open();
    const written = within(within(drawer).getByText("Written in").nextElementSibling as HTMLElement);
    const path = written.getByRole("link", { name: /Cart\.kt ?:12-30$/ });
    const icon = written.getByRole("link", { name: `Open ${CART_KT}:12-30 in github.com/acme/shop` });

    expect(path).toHaveAttribute("href", "/repositories/1/element?revision=5&id=8");
    expect(icon).toHaveAttribute("href", `https://github.com/acme/shop/blob/${currentRevision.commit.id}/${CART_KT}#L12-L30`);
    expect(path).not.toContainElement(icon);
    // A plain click opens the file in the panel: id 8 is what the panel asks for next.
    await user.click(path);
    expect(await open("Order")).toBeInTheDocument();
  });

  test("writes the path as text where the element is the file itself", async () => {
    stubApi({ element: () => jsonResponse(200, elementDetail({ name: "Cart.kt", category: "FILE", qualifiedName: CART_KT })) });
    renderWithProviders(<Page />);
    const drawer = await open("Cart.kt");
    const written = within(drawer).getByText("Written in").nextElementSibling as HTMLElement;

    expect(written).toHaveTextContent(`${CART_KT}:12-30`);
    expect(within(written).queryByRole("link")).not.toBeInTheDocument();
  });

  test("leads to the element's own page, by a link that a modified click can open in a new tab", async () => {
    stubApi();
    // Read before the panel opens, so that the link is there when the panel takes the focus.
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(["revisions", 5], revisionResponse());
    queryClient.setQueryData(["revisions", 5, "elements", 7], elementDetail());
    renderWithProviders(<Page />, { queryClient });
    // The link stands beside the title and is no part of the dialog's name.
    const drawer = await open("Cart");

    expect(await within(drawer).findByRole("link", { name: "Open page" })).toHaveAttribute(
      "href",
      "/repositories/3/element?revision=5&id=7",
    );
    // Enter on what the panel opens with closes it, and does not leave the page.
    await waitFor(() => expect(within(drawer).getByRole("button", { name: "Close" })).toHaveFocus());
  });

  test("lets a long name around it wrap", async () => {
    stubApi();
    renderWithProviders(<Page />);
    const around = within(await open()).getByRole("navigation", { name: "Declared inside" });
    expect(within(around).getByRole("link", { name: "cart" })).toHaveStyle({ whiteSpace: "normal", overflowWrap: "anywhere" });
  });

  test("shows every other property there is", async () => {
    stubApi({
      element: () =>
        jsonResponse(
          200,
          elementDetail({
            name: "",
            visibility: undefined,
            abstractness: undefined,
            mutable: true,
            static: false,
            test: true,
            external: true,
            origin: "SYNTHESIZED",
            fileStatus: "SYNTAX_ERRORS",
            evidence: "@Component",
            path: undefined,
            signature: undefined,
            modifiers: [],
            ancestors: [],
          }),
        ),
    });
    renderWithProviders(<Page />);
    const drawer = await open("(no name)");
    for (const word of ["Can change", "Belongs to an instance", "test", "external", "Synthesized"]) {
      expect(within(drawer).getByText(word)).toBeInTheDocument();
    }
    expect(within(drawer).getByText("Has syntax errors")).toBeInTheDocument();
    expect(within(drawer).getByText("Derived because").nextElementSibling).toHaveTextContent("@Component");
    expect(within(drawer).getByText(/^A framework makes this of the function around it/)).toBeInTheDocument();
    expect(within(drawer).getByText("Not written in any file")).toBeInTheDocument();
  });

  test("says of a table that only some of the ways code uses it are followed", async () => {
    stubApi({
      element: () =>
        jsonResponse(200, elementDetail({ kind: "jakarta.table", category: "VALUE", evidence: "@Entity, @Table" })),
    });
    renderWithProviders(<Page />);
    const drawer = await open();
    expect(within(drawer).getByText(/^A framework makes this of the class, object or member around it/)).toHaveTextContent(
      "Aleph follows only some of the ways code uses a table.",
    );
  });

  test("says that dependencies were not computed rather than that there are none", async () => {
    const none = { exact: 0, container: 0, candidate: 0 };
    const element = elementDetail({ mutable: false, static: true, dependsOn: none, usedBy: none, unresolved: 0, references: 0 });
    const api = stubApi({
      revision: { dependencies: undefined, resolution: undefined },
      element: () => jsonResponse(200, element),
    });
    const user = userEvent.setup();
    renderWithProviders(<Page />);
    const drawer = await open();

    expect(within(drawer).getByText("Cannot change")).toBeInTheDocument();
    expect(within(drawer).getByText("Belongs to the type")).toBeInTheDocument();
    expect(within(drawer).getByText("Depends on", { selector: "dt" }).nextElementSibling).toHaveTextContent("not computed");
    expect(await within(drawer).findByText(/made without binding names/)).toBeInTheDocument();
    await user.click(within(drawer).getByRole("tab", { name: "Unresolved" }));
    expect(within(drawer).getByText(/made without binding names/)).toBeInTheDocument();
    expect(urls(api).filter((url) => url.includes("dependencies") || url.includes("unresolved"))).toEqual([]);
  });

  test("lists what it depends on, each with how surely, and leads to the other element", async () => {
    const api = stubApi({
      dependencies: (url) =>
        url.includes("OUTGOING")
          ? page(
              [
                {
                  element: other,
                  counts: [
                    { category: "CALL", kind: "kotlin.calls", certainty: "EXACT", count: 3 },
                    { category: "CALL", kind: "kotlin.calls", certainty: "CANDIDATE", count: 1 },
                  ],
                  totals: { exact: 3, container: 0, candidate: 1 },
                },
              ],
              41,
            )
          : page([]),
    });
    const user = userEvent.setup();
    renderWithProviders(<Page />);
    const drawer = await open();

    const list = await within(drawer).findByRole("list", { name: "Depends on" });
    expect(within(list).getAllByText("calls × 3")).toHaveLength(1);
    expect(within(list).getByText("exact")).toBeInTheDocument();
    expect(within(list).getByText("candidate")).toBeInTheDocument();
    expect(within(drawer).getByText("41 total")).toBeInTheDocument();
    await user.click(within(drawer).getByRole("button", { name: "Next page" }));
    expect(urls(api).some((url) => url.includes("page=2&pageSize=20&sort=-count"))).toBe(true);

    await user.click(within(drawer).getByRole("tab", { name: "Used by" }));
    expect(await within(drawer).findByText("Nothing outside it was found to use it.")).toBeInTheDocument();

    await user.click(within(drawer).getByRole("tab", { name: "Depends on" }));
    const used = await within(drawer).findByRole("link", { name: /Order/ });
    expect(used).toHaveAttribute("href", "/repositories/1/element?revision=5&id=8");
    await user.click(used);
    expect(await open("Order")).toBeInTheDocument();
  });

  test("lists what stayed unresolved and what it contains", async () => {
    stubApi({
      unresolved: page([
        { id: 1, source: other, kind: "kotlin.calls", category: "CALL", name: "total", reason: "RECEIVER_UNKNOWN", count: 2, path: "a/B.kt", line: 4 },
        {
          id: 2,
          source: { ...other, id: 7 },
          kind: "kotlin.calls",
          category: "CALL",
          name: "sum",
          reason: "NOT_FOUND",
          count: 1,
          path: "a/C.kt",
          line: 9,
        },
      ]),
      children: page([elementSummary({ id: 8, name: "Order" })]),
    });
    const user = userEvent.setup();
    renderWithProviders(<Page />);
    const drawer = await open();

    await user.click(await within(drawer).findByRole("tab", { name: "Unresolved" }));
    const unresolved = await within(drawer).findByRole("list", { name: "Unresolved" });
    expect(within(unresolved).getByText("The type it is called on is not known")).toBeInTheDocument();
    expect(within(unresolved).getByText("Nothing by this name was found")).toBeInTheDocument();
    expect(unresolved).toHaveTextContent("a/B.kt:4");
    // Only the one written in something inside says where.
    expect(within(unresolved).getAllByRole("link", { name: /Order/ })).toHaveLength(1);
    await user.click(within(unresolved).getByRole("link", { name: /Order/ }));
    expect(await open("Order")).toBeInTheDocument();

    const next = await open("Order");
    await user.click(await within(next).findByRole("tab", { name: "Contains" }));
    const contains = await within(next).findByRole("list", { name: "Contains" });
    await user.click(within(contains).getByRole("link", { name: /Order/ }));
    expect(contains).toBeInTheDocument();
  });

  test("leads to the element around it", async () => {
    const api = stubApi();
    api.mockImplementationOnce(async () => jsonResponse(200, elementDetail({ ancestors: [{ ...other }] })));
    const user = userEvent.setup();
    renderWithProviders(<Page />);
    const drawer = await open();
    const around = within(within(drawer).getByRole("navigation", { name: "Declared inside" })).getByRole("link", { name: /Order/ });
    expect(around).toHaveAttribute("href", "/repositories/1/element?revision=5&id=8");
    await user.click(around);
    expect(await open("Order")).toBeInTheDocument();
  });

  test("says that an element of a replaced index is gone, and tags other failures", async () => {
    stubApi({ element: () => jsonResponse(404, {}) });
    renderWithProviders(<Page />);
    expect(await screen.findByText(/This element is no longer there/)).toBeInTheDocument();
    vi.unstubAllGlobals();

    stubApi({ element: () => jsonResponse(500, {}) });
    renderWithProviders(<Page />);
    expect(await screen.findByText("Load failed (500)")).toBeInTheDocument();
  });

  test("tags a tab that cannot be read", async () => {
    const api = stubApi();
    renderWithProviders(<Page />);
    api.mockImplementation(async (url: string) => {
      if (url.includes("dependencies")) return jsonResponse(500, {});
      if (url.includes("kinds")) return jsonResponse(200, kindList);
      if (url.includes("elements/7")) return jsonResponse(200, elementDetail());
      return jsonResponse(200, revisionResponse());
    });
    expect(await screen.findByText("Load failed (500)")).toBeInTheDocument();
  });

  test("has a tab for what was measured", async () => {
    stubApi();
    const user = userEvent.setup();
    renderWithProviders(<Page />);
    const drawer = await open();

    await user.click(await within(drawer).findByRole("tab", { name: "Measures" }));
    // The fixture's revision was made without measuring.
    expect(within(drawer).getByRole("tabpanel")).toHaveTextContent("Not measured. Index again.");
  });
});

describe("Element drawer, with the repository's address known", () => {
  beforeEach(() => signInAsUser());
  afterEach(() => vi.unstubAllGlobals());

  const blob = `https://github.com/acme/shop/blob/${currentRevision.commit.id}`;
  const file = { ...other, id: 9, name: "Order.kt", qualifiedName: "src/Order.kt", kind: "kotlin.file", category: "FILE" as const };
  const counts = [{ kind: "kotlin.calls", category: "CALL", certainty: "EXACT", count: 1 }];

  test("leads to where the element is written, to a file it depends on and to an unresolved place", async () => {
    stubApi({
      dependencies: () => page([{ element: file, counts }]),
      unresolved: page([
        {
          id: 1,
          source: { ...other, id: 7 },
          name: "gone",
          kind: "kotlin.calls",
          category: "CALL",
          reason: "NOT_FOUND",
          path: "src/main/kotlin/shop/cart/Cart.kt",
          line: 14,
          count: 1,
        },
      ]),
    });
    renderWithProviders(
      <InSourceScope>
        <Page />
      </InSourceScope>,
    );
    const drawer = await open();
    const link = (place: string) => within(drawer).findByRole("link", { name: `Open ${place} in github.com/acme/shop` });

    expect(await link("src/main/kotlin/shop/cart/Cart.kt:12-30")).toHaveAttribute(
      "href",
      `${blob}/src/main/kotlin/shop/cart/Cart.kt#L12-L30`,
    );
    expect(await link("src/Order.kt")).toHaveAttribute("href", `${blob}/src/Order.kt`);

    await userEvent.click(within(drawer).getByRole("tab", { name: "Unresolved" }));
    expect(await link("src/main/kotlin/shop/cart/Cart.kt:14")).toHaveAttribute(
      "href",
      `${blob}/src/main/kotlin/shop/cart/Cart.kt#L14`,
    );
  });
});

describe("Element drawer, what it depends on", () => {
  beforeEach(() => signInAsUser());

  afterEach(() => vi.unstubAllGlobals());

  const row = (id: number, name: string, external: boolean) => ({
    element: { id, name, qualifiedName: `any.${name}`, kind: "kotlin.class", category: "TYPE" as const, external },
    counts: [],
    totals: { exact: 1, container: 0, candidate: 0 },
  });
  const own = row(8, "Order", false);
  const library = row(30, "String", true);
  const dependencies = (url: string) =>
    url.includes("external=false") ? dependencyPage([own], 1, 1200) : dependencyPage([own, library]);
  const asked = (api: ReturnType<typeof stubApi>) => urls(api).filter((url) => url.includes("/dependencies?"));

  test("leaves libraries out until they are asked for, and says how many", async () => {
    const api = stubApi({ dependencies });
    renderWithProviders(<Page />);
    const drawer = await open();

    const list = await within(drawer).findByRole("list", { name: "Depends on" });
    const control = within(drawer).getByRole("switch", { name: "Libraries" });
    expect(control).not.toBeChecked();
    expect(control).toHaveAccessibleDescription("Left out of this list: 1,200");
    expect(within(list).queryByRole("link", { name: "String" })).not.toBeInTheDocument();
    expect(asked(api).at(-1)).toContain("external=false");

    await userEvent.click(control);

    expect(await within(drawer).findByRole("link", { name: "String" })).toBeInTheDocument();
    expect(asked(api).at(-1)).not.toContain("external");
    // The switch is the same one as before the change, and keeps the focus.
    expect(control).toBeChecked();
    expect(control).toHaveFocus();
    expect(control).not.toHaveAttribute("aria-describedby");
  });

  test.each([
    ["only libraries are there", true, 3, "No dependency on anything else in this repository was found."],
    ["there is nothing at all", true, 0, "No dependency on anything outside it was found."],
    ["its references were not read", false, 3, "Not known: the references written in it were not read."],
  ])("says what an empty list means where %s", async (_case, referencesRead, leftOut, words) => {
    stubApi({
      element: () => jsonResponse(200, elementDetail({ referencesRead })),
      dependencies: () => dependencyPage([], 0, leftOut),
    });
    renderWithProviders(<Page />);
    const drawer = await open();

    expect(await within(drawer).findByText(words)).toBeInTheDocument();
    expect(within(drawer).getByRole("switch", { name: "Libraries" })).toBeInTheDocument();
  });

  test("has no switch on what uses it, and asks for no choice there", async () => {
    const api = stubApi({ dependencies });
    renderWithProviders(<Page />);
    const drawer = await open();
    await within(drawer).findByRole("switch", { name: "Libraries" });

    await userEvent.click(within(drawer).getByRole("tab", { name: "Used by" }));

    await within(drawer).findByRole("list", { name: "Used by" });
    expect(within(drawer).queryByRole("switch")).not.toBeInTheDocument();
    expect(asked(api).at(-1)).toContain("direction=INCOMING");
    expect(asked(api).at(-1)).not.toContain("external");
  });

  test("has no switch for an element of a library, which lists all of it", async () => {
    const api = stubApi({ element: () => jsonResponse(200, elementDetail({ external: true })), dependencies });
    renderWithProviders(<Page />);
    const drawer = await open();

    expect(await within(drawer).findByRole("link", { name: "String" })).toBeInTheDocument();
    expect(within(drawer).queryByRole("switch")).not.toBeInTheDocument();
    expect(asked(api).at(-1)).not.toContain("external");
  });
});
