import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router-dom";
import type { CodeMap, MapFile } from "../api/codeMap";
import type { Revision } from "../api/revisions";
import i18n from "../i18n";
import {
  currentRevision,
  elementDetail,
  elementMeasures,
  indexJob,
  kindList,
  repositoryResponse,
  revisionMeasures,
  revisionResponse,
} from "../test/fixtures";
import { jsonResponse, mockFetch } from "../test/http";
import { act, fireEvent, renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsUser } from "../test/session";
import RepositoryMap from "./RepositoryMap";

// jsdom measures nothing, and a map without a size draws nothing.
vi.mock("@mantine/hooks", async (original) => ({
  ...(await original<typeof import("@mantine/hooks")>()),
  useElementSize: () => ({ ref: () => undefined, width: 800, height: 600 }),
}));

const changes = { total: 25, recent: 8.46, fixes: 6, unknownKind: 5 };
const mapFile = (id: number, name: string, lines: number, parentId: number, recentReaching?: number): MapFile => ({
  id,
  name,
  parentId,
  lines,
  path: `src/${name}`,
  test: false,
  measures:
    recentReaching === undefined
      ? undefined
      : elementMeasures({ changes: { ...changes, reaching: Math.ceil(recentReaching), recentReaching } }),
});
const MAP: CodeMap = {
  containers: [
    { id: 1, name: "app", kind: "jvm.gradle_module", category: "MODULE", files: 4, lines: 1000 },
    { id: 2, parentId: 1, name: "shop.cart", kind: "jvm.package", category: "NAMESPACE", files: 2, lines: 700 },
    { id: 3, parentId: 1, name: "shop.pay", kind: "jvm.package", category: "NAMESPACE", files: 2, lines: 300 },
  ],
  files: [
    mapFile(7, "Cart.kt", 400, 2, 9.25),
    mapFile(8, "Items.kt", 300, 2, 0),
    mapFile(9, "Card.kt", 200, 3, 1.5),
    mapFile(10, "Broken.kt", 100, 3),
  ],
  totalFiles: 4,
  totalLines: 1000,
  truncated: false,
};

function stubApi({ map = MAP, revision = {} }: { map?: CodeMap | Response; revision?: Partial<Revision> } = {}) {
  const api = mockFetch([
    {
      match: "/api/v1/repositories/3",
      respond: () => jsonResponse(200, repositoryResponse({ currentRevision, latestJob: indexJob() })),
    },
    {
      match: /\/api\/v1\/revisions\/\d+$/,
      respond: () => jsonResponse(200, revisionResponse({ measures: revisionMeasures(), ...revision })),
    },
    { match: "/api/v1/kinds", respond: () => jsonResponse(200, kindList) },
    { match: /\/code-map\?/, respond: () => (map instanceof Response ? map : jsonResponse(200, map)) },
    { match: "/api/v1/revisions/5/elements/404", respond: () => jsonResponse(404, {}) },
    { match: /\/api\/v1\/revisions\/5\/elements\/2$/, respond: () => jsonResponse(200, elementDetail({ id: 2, name: "shop.cart", category: "NAMESPACE", ancestors: [] })) },
    { match: /\/api\/v1\/revisions\/5\/elements\/\d+$/, respond: () => jsonResponse(200, elementDetail()) },
    {
      match: /\/elements\/\d+\/dependencies\?/,
      respond: () => jsonResponse(200, { items: [], page: 1, pageSize: 20, total: 0, leftOut: { external: 0 } }),
    },
  ]);
  vi.stubGlobal("fetch", api);
  return api;
}

const asked = (api: ReturnType<typeof stubApi>) =>
  api.mock.calls.map(([url]) => url).filter((url) => url.includes("/code-map?"));

function Address() {
  return <output data-testid="address">{useLocation().search}</output>;
}

function renderPage(search = "") {
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/repositories/:id/map" element={<RepositoryMap />} />
      </Routes>
      <Address />
    </>,
    { route: `/repositories/3/map${search}` },
  );
}

const theMap = () => screen.findByRole("group", { name: /^Code map/ });
const address = () => screen.getByTestId("address").textContent ?? "";

describe("the code map", () => {
  beforeEach(() => signInAsUser());
  afterEach(async () => {
    vi.unstubAllGlobals();
    localStorage.clear();
    await i18n.changeLanguage("en");
  });

  test("draws every file with its measure, and tells 0 from what was not measured", async () => {
    const api = stubApi();
    renderPage();
    const map = await theMap();

    const strong = within(map).getByRole("button", { name: "9.3 Cart.kt: Recent changes that reached many 9.3. 400 lines." });
    expect(strong).toHaveAttribute("data-shade", "5");
    expect(strong).toHaveTextContent("9.3");
    expect(within(map).getByRole("button", { name: /^Items\.kt: .* 0\./ })).toHaveAttribute("data-shade", "0");
    expect(within(map).getByRole("button", { name: /^Broken\.kt: not measured\./ })).toHaveAttribute("data-shade", "none");
    expect(new URLSearchParams(asked(api)[0].split("?")[1]).get("test")).toBe("false");
    expect(screen.getByText(/4 files, 1,000 lines\. Test code is not shown\./)).toBeInTheDocument();
    const legend = screen.getByRole("list", { name: "What the colours mean" });
    expect(within(legend).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "0 (1 file)", "under 1 (0 files)", "1 to 2 (1 file)", "2 to 4 (0 files)", "4 to 8 (0 files)", "8 and more (1 file)", "not measured (1 file)",
    ]);
  });

  test("colours the same files by another measure, which the address keeps", async () => {
    stubApi();
    renderPage();
    await theMap();
    await userEvent.click(screen.getByRole("radio", { name: "Used by" }));
    expect(await screen.findByRole("button", { name: "12 Items.kt: Used by 12. 300 lines." })).toHaveAttribute("data-shade", "3");
    expect(address()).toContain("measure=fanIn");
  });

  test("goes into a package on a double click or Enter, and back by the breadcrumbs", async () => {
    const api = stubApi();
    renderPage();
    const map = await theMap();
    const cart = within(map).getByRole("button", { name: /^shop\.cart: 2 files, 700 lines/ });
    act(() => cart.focus());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(address()).toContain("scope=2"));
    await waitFor(() => expect(asked(api).at(-1)).toContain("scopeId=2"));

    await userEvent.click(await screen.findByRole("button", { name: "Whole repository" }));
    await waitFor(() => expect(address()).not.toContain("scope="));
    await userEvent.dblClick(within(await theMap()).getByRole("button", { name: /^shop\.pay:/ }));
    expect(address()).toContain("scope=3");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test("a click opens the panel, of a file at once and of a package when no second click comes", async () => {
    stubApi();
    renderPage();
    const map = await theMap();
    await userEvent.click(within(map).getByRole("button", { name: /Cart\.kt/ }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(within(await theMap()).getByRole("button", { name: /^shop\.pay:/ }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(address()).not.toContain("scope=");
  });

  test("is one stop for the Tab key, and the arrow keys move inside it", async () => {
    stubApi();
    renderPage();
    const map = await theMap();
    const places = within(map).getAllByRole("button");
    expect(places.filter((place) => place.tabIndex === 0)).toHaveLength(1);
    const first = within(map).getByRole("button", { name: /Cart\.kt/ });
    act(() => first.focus());
    await userEvent.keyboard("{ArrowDown}{ArrowRight}{ArrowLeft}");
    expect(map).toContainElement(document.activeElement as HTMLElement);
    expect(document.activeElement).not.toBe(first);
    expect(places.filter((place) => place.tabIndex === 0)).toEqual([document.activeElement]);
  });

  test("says what a place is while it is pointed at, until Escape", async () => {
    stubApi();
    renderPage();
    const map = await theMap();
    const card = within(map).getByRole("button", { name: /Card\.kt/ });
    fireEvent.mouseEnter(card);
    expect(within(map).getByText(/^Card\.kt: .*200 lines\.$/)).toBeInTheDocument();
    fireEvent.mouseLeave(card);
    expect(within(map).queryByText(/^Card\.kt: /)).not.toBeInTheDocument();
    act(() => card.focus());
    expect(within(map).getByText(/^Card\.kt: /)).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(within(map).queryByText(/^Card\.kt: /)).not.toBeInTheDocument();
  });

  test("lists the strongest beside the map, and marks the one pointed at", async () => {
    stubApi();
    renderPage();
    const map = await theMap();
    const list = screen.getByRole("region", { name: "Strongest here" });
    const [first, second, ...rest] = within(list).getAllByRole("listitem");
    expect([first.textContent, second.textContent, rest.length]).toEqual(["Cart.kt9.3", "Card.kt1.5", 0]);
    const name = within(second).getByRole("link");
    expect(name.getAttribute("href")).toMatch(/^\/repositories\/3\/element\?revision=5&id=\d+$/);
    fireEvent.mouseEnter(name);
    expect(within(map).getByRole("button", { name: /Card\.kt/ })).toHaveAttribute("data-marked");
    fireEvent.mouseLeave(name);
    expect(within(map).getByRole("button", { name: /Card\.kt/ })).not.toHaveAttribute("data-marked");
    act(() => name.focus());
    expect(within(map).getByRole("button", { name: /Card\.kt/ })).toHaveAttribute("data-marked");
    await userEvent.click(name);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(within(list).getByRole("link", { name: "The whole list" })).toHaveAttribute("href", "/repositories/3/elements?files=recentReaching");
  });

  test("shows test code when asked, and remembers it", async () => {
    const api = stubApi();
    renderPage();
    await theMap();
    await userEvent.click(screen.getByRole("switch", { name: "Test code" }));
    await waitFor(() => expect(asked(api)).toHaveLength(2));
    expect(asked(api)[1]).not.toContain("test=");
    expect(localStorage.getItem("aleph.viewSettings.map.tests")).toBe("true");
  });

  test("says why a measure is missing, and what is not drawn", async () => {
    stubApi({ map: { ...MAP, truncated: true, totalFiles: 9000 }, revision: { measures: revisionMeasures({ reachCounted: false }) } });
    renderPage();
    await theMap();
    expect(await screen.findByText(/was not counted in this index/)).toBeInTheDocument();
    expect(screen.getByText(/Only the 4 largest of 9,000 files/)).toBeInTheDocument();
    expect(screen.queryByText("No file here has any.")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Complexity" }));
    expect(screen.queryByText(/was not counted in this index/)).not.toBeInTheDocument();
  });

  test("an address of another index or of no place starts from the top and says so", async () => {
    stubApi();
    const { unmount } = renderPage("?revision=4&scope=2&measure=recent");
    expect(await screen.findByText(/A newer index replaced/)).toBeInTheDocument();
    await waitFor(() => expect(address()).toBe("?revision=5&measure=recent"));
    unmount();
    renderPage("?revision=5&scope=404");
    expect(await screen.findByText(/That place is not in this index/)).toBeInTheDocument();
    await waitFor(() => expect(address()).not.toContain("scope"));
  });

  test("says that there is nothing to draw, and that it could not be loaded", async () => {
    stubApi({ map: { containers: [], files: [], totalFiles: 0, totalLines: 0, truncated: false } });
    const { unmount } = renderPage();
    expect(await screen.findByText("No file here that Aleph could read.")).toBeInTheDocument();
    unmount();
    stubApi({ map: jsonResponse(500, {}) });
    renderPage();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  test("speaks Polish", async () => {
    await i18n.changeLanguage("pl");
    stubApi();
    renderPage();
    expect(await screen.findByRole("button", { name: "9,3 Cart.kt: Ostatnie zmiany, które dotknęły wielu 9,3. 400 wierszy." })).toBeInTheDocument();
  });

  test("does not say that no file has any where nothing drawn was measured", async () => {
    stubApi({ map: { ...MAP, files: [mapFile(10, "Broken.kt", 100, 3)] } });
    renderPage();
    const strongest = await screen.findByRole("region", { name: "Strongest here" });
    expect(within(strongest).getByText(/^not measured$/i)).toBeInTheDocument();
    expect(screen.queryByText("No file here has any.")).not.toBeInTheDocument();
  });
});

describe("the code map in a period", () => {
  beforeEach(() => signInAsUser());
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  const inPeriod = (commits: number): CodeMap => ({
    ...MAP,
    files: [mapFile(7, "Cart.kt", 400, 2, 3), mapFile(8, "Items.kt", 300, 2, 0)],
    totalFiles: 2,
    period: { last: "30d", commits },
  });

  test("asks for the period, and names and writes its numbers as counts", async () => {
    const api = stubApi({ map: inPeriod(7) });
    renderPage("?last=30d");

    const map = await screen.findByRole("group", { name: /^Code map/ });

    expect(new URLSearchParams(asked(api).at(-1)?.split("?")[1]).get("last")).toBe("30d");
    expect(within(map).getByRole("button", { name: /Cart\.kt: Changes that reached many 3\./ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Changes" })).toBeInTheDocument();
    expect(screen.getByText(/^Colour: the file's changes in the period/)).toBeInTheDocument();
    // Counts have no number between 0 and 1.
    const legend = screen.getByRole("list", { name: "What the colours mean" });
    expect(legend).not.toHaveTextContent(/under/);
    expect(legend).toHaveTextContent("8 and more");
    expect(screen.queryByText("No commit was written in this period.")).not.toBeInTheDocument();

    // The map writes its own address first, and the period is put back into it.
    await waitFor(() => expect(screen.getByTestId("address")).toHaveTextContent("measure=recentReaching&last=30d"));
    await userEvent.click(screen.getByRole("radio", { name: "Changes" }));
    expect(await screen.findByText(/^Colour: the commits of the period that changed the file\./)).toBeInTheDocument();
  });

  test("says that the period has no commit", async () => {
    stubApi({ map: inPeriod(0) });
    renderPage("?last=30d");

    expect(await screen.findByText("No commit was written in this period.")).toBeInTheDocument();
  });
});
