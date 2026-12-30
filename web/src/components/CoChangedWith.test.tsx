import { afterEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import type { CoChange } from "../api/coChanges";
import type { ElementDetail } from "../api/elements";
import type { Revision } from "../api/revisions";
import {
  coChange,
  coChangeHistory,
  detailMeasures,
  elementDetail,
  revisionMeasures,
  revisionResponse,
} from "../test/fixtures";
import { jsonResponse, mockFetch } from "../test/http";
import { renderWithProviders, screen, waitFor, within } from "../test/render";
import { InElementPages } from "../test/sourceScope";
import ElementMeasuresTab from "./ElementMeasuresTab";

const FILE: Partial<ElementDetail> = { id: 7, category: "FILE", name: "Cart.kt" };

function stubApi(pairs: CoChange[] = [coChange()]) {
  const api = mockFetch([
    {
      match: /\/co-changes\/\d+\/commits\?/,
      respond: () =>
        jsonResponse(200, {
          items: [{ commit: "89abcdef01", authoredAt: 1_790_000_000_000, kind: "FIX", summary: "fix: totals" }],
          page: 1,
          pageSize: 20,
          total: 1,
        }),
    },
    {
      match: /\/api\/v1\/revisions\/5\/co-changes\?/,
      respond: () => jsonResponse(200, { items: pairs, page: 1, pageSize: 20, total: pairs.length }),
    },
  ]);
  vi.stubGlobal("fetch", api);
  return api;
}

const asked = (api: ReturnType<typeof stubApi>) =>
  new URLSearchParams(
    api.mock.calls
      .map(([url]) => url)
      .filter((url) => url.includes("/co-changes?"))
      .at(-1)
      ?.split("?")[1],
  );

function render(element: Partial<ElementDetail> = {}, revision: Partial<Revision> = {}, route = "/") {
  const onOpenElement = vi.fn();
  renderWithProviders(
    <InElementPages>
      <ElementMeasuresTab
        element={elementDetail({ measures: detailMeasures({ changes: undefined }), ...FILE, ...element })}
        revision={revisionResponse({ measures: revisionMeasures(), history: coChangeHistory, ...revision })}
        onOpenElement={onOpenElement}
      />
    </InElementPages>,
    { route },
  );
  return onOpenElement;
}

const TITLE = "Changes together with";
const part = () => screen.getByRole("heading", { level: 3, name: TITLE }).closest("section") as HTMLElement;
const list = () => screen.findByRole("list", { name: TITLE });

describe("What changes together with a file", () => {
  afterEach(() => vi.unstubAllGlobals());

  test("lists the other file of each pair, without those set aside", async () => {
    const api = stubApi([
      coChange(),
      // This file may be either of the two.
      coChange({
        id: 2,
        first: { path: "shop/Order.kt", elementId: 9, changes: 30 },
        second: { path: "shop/cart/Cart.kt", elementId: 7, changes: 10 },
        shared: 1,
        dependency: "UNKNOWN",
      }),
    ]);
    const onOpenElement = render();

    const items = within(await list()).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("web/src/cart.ts");
    expect(items[0]).toHaveTextContent("Changed together in 8 commits");
    expect(items[0]).toHaveTextContent("Between them: nothing found");
    expect(items[0]).not.toHaveTextContent("Cart.kt");
    expect(items[0]).not.toHaveTextContent("Set aside:");
    expect(items[1]).toHaveTextContent("Changed together in 1 commit");
    expect(items[1]).toHaveTextContent("Between them: cannot be told");
    expect(asked(api).get("elementId")).toBe("7");
    expect(asked(api).getAll("setAside")).toEqual(["NONE"]);
    expect(asked(api).has("dependency")).toBe(false);
    expect(part()).toHaveTextContent("A missing file is not proof that there is no link.");

    const other = within(items[1]).getByRole("link", { name: /^shop ?\/ ?Order\.kt$/ });
    expect(other).toHaveAttribute("href", "/repositories/1/element?revision=5&id=9");
    await userEvent.click(other);
    expect(onOpenElement).toHaveBeenCalledWith(9);
  });

  test("lists the pairs set aside on request, with why, and leaves them out again", async () => {
    const api = stubApi([coChange({ setAside: "TEST" })]);
    render();
    await list();
    expect(part()).toHaveTextContent("Pairs with test code, documents, translations or generated files are left out.");

    await userEvent.click(within(part()).getByRole("button", { name: "Show them" }));

    await waitFor(() => expect(asked(api).has("setAside")).toBe(false));
    expect(part()).toHaveTextContent("Pairs that are set aside are listed too.");
    expect(await within(await list()).findByText("Set aside: Test code")).toBeInTheDocument();

    await userEvent.click(within(part()).getByRole("button", { name: "Leave them out" }));
    expect(within(part()).getByRole("button", { name: "Show them" })).toBeInTheDocument();
  });

  test("opens a pair into its commits", async () => {
    const api = stubApi();
    render();
    const files = "src/main/kotlin/shop/cart/Cart.kt and web/src/cart.ts";

    await userEvent.click(within(await list()).getByRole("button", { name: `Commits that changed ${files}` }));

    expect(await screen.findByRole("list", { name: `Commits that changed both ${files}` })).toHaveTextContent("fix: totals");
    expect(api.mock.calls.some(([url]) => url.includes("/co-changes/1/commits?"))).toBe(true);
  });

  test("says that there is none with 5 shared commits", async () => {
    stubApi([]);
    render();

    expect(await screen.findByText("No pair with 5 shared commits.")).toBeInTheDocument();
  });

  test("says how many pairs were left out, which may be those of this file", async () => {
    stubApi([]);
    render({}, { history: { ...coChangeHistory, coChanges: { commits: 200, tooLarge: 3, leftOut: 1200 } } });
    expect(await within(part()).findByText("No pair with 5 shared commits.")).toBeInTheDocument();
    expect(part()).toHaveTextContent("so the weakest were left out: 1,200.");
  });

  test("says why they were not counted as the part “Changes” does", () => {
    const api = stubApi();
    render({}, { history: { state: "SHALLOW" } });

    expect(part()).toHaveTextContent(/git fetch --unshallow/);
    expect(api).not.toHaveBeenCalled();
  });

  test("lists them for a file of a revision that measured nothing", async () => {
    stubApi();
    render({ measures: undefined }, { measures: undefined });

    expect(screen.getByText("Not measured. Index again.")).toBeInTheDocument();
    expect(await list()).toHaveTextContent("web/src/cart.ts");
  });

  test.each([
    ["an element that is not a file", { category: "TYPE" as const }],
    ["a file outside the repository", { external: true }],
  ])("has no such part for %s", (_, element) => {
    const api = stubApi();
    render(element);

    expect(screen.queryByRole("heading", { name: TITLE })).not.toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
  });
});

describe("What changes together with a file in a period", () => {
  afterEach(() => vi.unstubAllGlobals());

  test("asks for the pairs and their commits in the period", async () => {
    const api = stubApi();
    render({}, {}, "/?last=90d");

    const items = within(await list()).getAllByRole("listitem");
    expect(asked(api).get("last")).toBe("90d");

    await userEvent.click(within(items[0]).getByRole("button", { name: /^Commits that changed/ }));
    await waitFor(() =>
      expect(api.mock.calls.map(([url]) => url)).toContainEqual(expect.stringMatching(/commits\?.*last=90d/)),
    );
  });

  test("says that the period has no commit, which is not that nothing changes together", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch([
        {
          match: /\/co-changes\?/,
          respond: () => jsonResponse(200, { items: [], page: 1, pageSize: 20, total: 0, period: { commits: 0 } }),
        },
      ]),
    );
    render({}, {}, "/?since=2030-01-01");

    expect(await screen.findByText("No commit was written in this period.")).toBeInTheDocument();
    expect(screen.queryByText("No pair with 5 shared commits.")).not.toBeInTheDocument();
  });
});
