// The two choices an address of the element list carries at once: the period of history, and libraries shown.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  currentRevision,
  elementMeasures,
  elementSummary,
  indexJob,
  kindList,
  repositoryResponse,
  revisionMeasures,
  revisionResponse,
} from "../test/fixtures";
import { setShownExternal } from "../hooks/useShownExternal";
import { jsonResponse, mockFetch } from "../test/http";
import { act, cleanup, renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsUser } from "../test/session";
import RepositoryElements from "./RepositoryElements";

const INDEXED = repositoryResponse({ currentRevision, latestJob: indexJob() });

/** Two pages of one element each, as far as the list can tell; [period] is what the address of the request asks for. */
function listed(url: string) {
  const asked = new URLSearchParams(url.split("?")[1]);
  const second = asked.get("page") === "2";
  const items = [elementSummary({ ...(second ? { id: 7, name: "Basket" } : { id: 2, name: "Cart" }), measures: elementMeasures() })];
  const last = asked.get("last");
  return jsonResponse(200, {
    items,
    page: second ? 2 : 1,
    pageSize: 20,
    total: 40,
    ...(last && { period: { last, since: "2023-12-03", until: "2024-01-01", commits: 5 } }),
  });
}

function stubApi() {
  const api = mockFetch([
    { match: "/api/v1/repositories/3", respond: () => jsonResponse(200, INDEXED) },
    {
      match: /\/api\/v1\/revisions\/\d+$/,
      // A period is offered only where the history is all there.
      respond: () => jsonResponse(200, revisionResponse({ measures: revisionMeasures(), history: { state: "COMPLETE" } })),
    },
    { match: "/api/v1/kinds", respond: () => jsonResponse(200, kindList) },
    { match: /\/api\/v1\/revisions\/\d+\/elements\?/, respond: listed },
  ]);
  vi.stubGlobal("fetch", api);
  return api;
}

type Api = ReturnType<typeof stubApi>;
const requests = (api: Api) =>
  api.mock.calls
    .map(([url]) => url)
    .filter((url) => url.includes("/elements?"))
    .map((url) => new URLSearchParams(url.split("?")[1]));
const settled = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

/** Where the router is, a move to another place of the page, and the browser's Back. */
function Address() {
  const { search, hash } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output aria-label="address">{search + hash}</output>
      <button onClick={() => void navigate("/repositories/3/elements#elsewhere")}>onwards</button>
      <button onClick={() => void navigate(-1)}>back</button>
    </>
  );
}

function renderPage(search = "") {
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/repositories/:id/elements" element={<RepositoryElements />} />
      </Routes>
      <Address />
    </>,
    { route: `/repositories/3/elements${search}` },
  );
}

/** What the address says, whatever the order of its parameters. */
const address = () => {
  const [search] = screen.getByRole("status", { name: "address" }).textContent!.split("#");
  return Object.fromEntries(new URLSearchParams(search));
};

async function choosePeriod(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(await screen.findByRole("combobox", { name: "Period of history" }));
  await user.click(await screen.findByRole("option", { name }));
}

const table = () => screen.findByRole("table", { name: "Elements" });

/** The switch is in the panel of the filters. */
async function switchLibraries(user: ReturnType<typeof userEvent.setup>) {
  if (!screen.queryByRole("switch", { name: "Libraries" })) {
    await user.click(await screen.findByRole("button", { name: /Filters/ }));
  }
  await user.click(await screen.findByRole("switch", { name: "Libraries" }));
}

describe("A period of history and libraries together", () => {
  beforeEach(() => signInAsUser());

  afterEach(() => {
    cleanup();
    setShownExternal(false);
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  test("keeps each choice while the other is changed, and asks with both", async () => {
    setShownExternal(true);
    const api = stubApi();
    const user = userEvent.setup();
    renderPage("?last=30d&external=on");
    await table();
    expect(address()).toEqual({ last: "30d", external: "on" });
    await waitFor(() => expect(requests(api).at(-1)?.get("last")).toBe("30d"));
    expect(requests(api).at(-1)?.get("external")).toBeNull();

    await switchLibraries(user);
    await waitFor(() => expect(address()).toEqual({ last: "30d" }));
    await waitFor(() => expect(requests(api).at(-1)?.get("external")).toBe("false"));
    expect(requests(api).at(-1)?.get("last")).toBe("30d");

    await switchLibraries(user);
    await waitFor(() => expect(address()).toEqual({ last: "30d", external: "on" }));

    await choosePeriod(user, "Last 90 days");
    await waitFor(() => expect(address()).toEqual({ last: "90d", external: "on" }));
    await waitFor(() => expect(requests(api).at(-1)?.get("last")).toBe("90d"));
    expect(requests(api).at(-1)?.get("external")).toBeNull();

    await choosePeriod(user, "Whole history");
    await waitFor(() => expect(address()).toEqual({ external: "on" }));
  });

  test("gives an earlier address both choices back, on Back", async () => {
    stubApi();
    const user = userEvent.setup();
    renderPage();
    await table();
    await user.click(screen.getByRole("button", { name: "onwards" }));
    await choosePeriod(user, "Last 30 days");
    await switchLibraries(user);
    await waitFor(() => expect(address()).toEqual({ last: "30d", external: "on" }));

    await user.click(screen.getByRole("button", { name: "back" }));

    // The first entry had neither, and both writers correct it in one pass.
    await waitFor(() => expect(screen.getByRole("status", { name: "address" })).not.toHaveTextContent("#elsewhere"));
    await waitFor(() => expect(address()).toEqual({ last: "30d", external: "on" }));
    await settled();
    expect(address()).toEqual({ last: "30d", external: "on" });
  });

  test.each([
    ["the period is changed", async (user: ReturnType<typeof userEvent.setup>) => choosePeriod(user, "Last 90 days")],
    ["libraries are switched", async () => act(() => setShownExternal(true))],
  ])("goes back to the first page where %s, asking once", async (_, change) => {
    const api = stubApi();
    const user = userEvent.setup();
    renderPage("?last=30d");
    await user.click(await screen.findByRole("button", { name: "2" }));
    await screen.findByRole("link", { name: "Basket" });
    const before = requests(api).length;

    await change(user);

    await waitFor(() => expect(within(screen.getByRole("table", { name: "Elements" })).getByRole("link", { name: /Cart/ })).toBeInTheDocument());
    await settled();
    expect(requests(api).slice(before).map((asked) => asked.get("page"))).toEqual(["1"]);
  });
});
