import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from "vitest";
import userEvent from "@testing-library/user-event";
import { notifications } from "@mantine/notifications";
import { Route, Routes } from "react-router-dom";
import type { UserResponse } from "../api/users";
import { userResponse } from "../test/fixtures";
import { jsonResponse, mockFetch, type MockRoute } from "../test/http";
import { footerClose, renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsAdmin, signInAsUser } from "../test/session";
import Users from "./Users";

const ALICE = userResponse({ id: 1 });
const BOB = userResponse({ id: 2, name: "Bob Basic", email: "bob@aleph.local", roles: [] });

const pageOf = (items: UserResponse[], total = items.length) => jsonResponse(200, { items, page: 1, pageSize: 20, total });
const list = (respond: (url: string) => Response): MockRoute => ({ match: "/api/v1/users", respond });
const remove = (respond: () => Response): MockRoute => ({ method: "DELETE", match: "/api/v1/users/2", respond });

function stubApi(...routes: MockRoute[]) {
  const api = mockFetch(routes);
  vi.stubGlobal("fetch", api);
  return api;
}

const listUrls = (api: ReturnType<typeof stubApi>) =>
  api.mock.calls.map(([url]) => url).filter((url) => url.startsWith("/api/v1/users?"));

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/users" element={<Users />} />
      <Route path="/" element={<p>home page</p>} />
    </Routes>,
    { route: "/users" },
  );
}

async function openMenu(name: string) {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: `Operations for ${name}` }));
  return user;
}

async function deleteBob() {
  const user = await openMenu("Bob Basic");
  await user.click(await screen.findByRole("menuitem", { name: "Delete Bob Basic" }));
  const dialog = await screen.findByRole("dialog");
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));
}

describe("Users page", () => {
  let toast: MockInstance;

  beforeEach(() => {
    signInAsAdmin();
    toast = vi.spyOn(notifications, "show").mockReturnValue("id");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    toast.mockRestore();
  });

  test("a regular user is sent home without a request", () => {
    signInAsUser();
    const api = stubApi();
    renderPage();
    expect(screen.getByText("home page")).toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
  });

  test("lists the accounts, marking administrators and the caller", async () => {
    const api = stubApi(list(() => pageOf([ALICE, BOB])));
    renderPage();
    expect(screen.getByLabelText("Loading…")).toBeInTheDocument();

    const alice = (await screen.findByText("Alice Admin")).closest("tr")!;
    expect(within(alice).getByText("You")).toBeInTheDocument();
    expect(within(alice).getByText("Admin")).toBeInTheDocument();
    const bob = screen.getByText("Bob Basic").closest("tr")!;
    expect(within(bob).queryByText("You")).not.toBeInTheDocument();
    expect(within(bob).getByText("—")).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "Users" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "New user" })).toHaveAttribute("href", "/users/new");
    expect(screen.getByText("2 total")).toBeInTheDocument();
    expect(listUrls(api)[0]).toBe("/api/v1/users?page=1&pageSize=20&sort=name");
  });

  test("the empty state spans every column", async () => {
    stubApi(list(() => pageOf([])));
    renderPage();
    const empty = await screen.findByText("No users");
    expect(empty.closest("td")).toHaveAttribute("colspan", String(screen.getAllByRole("columnheader").length));
  });

  test("a failed load says so, and claims no empty list", async () => {
    stubApi(list(() => jsonResponse(500, { title: "boom", status: 500 })));
    renderPage();
    expect(await screen.findByText("Failed to load users")).toBeInTheDocument();
    expect(screen.getByText("Load failed (500)")).toBeInTheDocument();
    expect(screen.queryByText("No users")).not.toBeInTheDocument();
  });

  test("the caller's own row can be edited but not deleted, and says why", async () => {
    stubApi(list(() => pageOf([ALICE, BOB])));
    renderPage();
    await openMenu("Alice Admin");
    expect(await screen.findByRole("menuitem", { name: "Edit Alice Admin" })).toHaveAttribute("href", "/users/1/edit");
    expect(screen.getByText("You cannot delete your own account.")).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Delete Alice Admin" })).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Reset password for Alice Admin" })).not.toBeInTheDocument();
  });

  test("deleting confirms, DELETEs, refetches and toasts", async () => {
    let deleted = false;
    const api = stubApi(
      list(() => pageOf(deleted ? [ALICE] : [ALICE, BOB])),
      remove(() => {
        deleted = true;
        return new Response(null, { status: 204 });
      }),
    );
    renderPage();
    await deleteBob();

    await waitFor(() => expect(screen.queryByText("Bob Basic")).not.toBeInTheDocument());
    expect(listUrls(api).length).toBeGreaterThanOrEqual(2);
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ message: "User deleted" }));
  });

  test.each([
    [403, "You cannot delete your own account."],
    [404, "User no longer exists."],
    [500, "Action failed (500)"],
  ])("a %i on delete is explained in the dialog", async (status, message) => {
    stubApi(
      list(() => pageOf([ALICE, BOB])),
      remove(() => jsonResponse(status, { title: "x", status })),
    );
    renderPage();
    await deleteBob();
    expect(await within(screen.getByRole("dialog")).findByText(message)).toBeInTheDocument();
    expect(toast).not.toHaveBeenCalled();
  });

  test("another account's password can be reset: confirm, then a one-time reveal", async () => {
    const api = stubApi(list(() => pageOf([ALICE, BOB])), {
      method: "PUT",
      match: "/api/v1/users/2/password",
      respond: () => new Response(null, { status: 204 }),
    });
    renderPage();
    const user = await openMenu("Bob Basic");
    await user.click(await screen.findByRole("menuitem", { name: "Reset password for Bob Basic" }));
    const confirm = await screen.findByRole("dialog", { name: "Reset password?" });
    expect(api.mock.calls.filter(([, init]) => init?.method === "PUT")).toHaveLength(0);
    await user.click(within(confirm).getByRole("button", { name: "Reset" }));

    const reveal = await screen.findByRole("dialog", { name: "Password reset" });
    const [, init] = api.mock.calls.find(([, i]) => i?.method === "PUT")!;
    const { password } = JSON.parse(init!.body as string) as { password: string };
    expect(within(reveal).getByText(/generated password for bob@aleph\.local/)).toBeInTheDocument();
    expect(within(reveal).queryByText(password)).not.toBeInTheDocument();
    await user.click(within(reveal).getByRole("button", { name: "Show password" }));
    expect(within(reveal).getByText(password)).toBeInTheDocument();

    await user.click(footerClose(reveal));
    await waitFor(() => expect(screen.queryByText(password)).not.toBeInTheDocument());
  });

  test("a failed reset is explained in the confirmation, which can be left", async () => {
    stubApi(list(() => pageOf([ALICE, BOB])), {
      method: "PUT",
      match: "/api/v1/users/2/password",
      respond: () => jsonResponse(404, { title: "Not Found", status: 404 }),
    });
    renderPage();
    const user = await openMenu("Bob Basic");
    await user.click(await screen.findByRole("menuitem", { name: "Reset password for Bob Basic" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Reset" }));
    expect(await within(dialog).findByText("User no longer exists.")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  test("deleting the only row of a later page goes back one page", async () => {
    const api = stubApi(
      list((url) => pageOf(url.includes("page=2") ? [BOB] : [ALICE], 21)),
      remove(() => new Response(null, { status: 204 })),
    );
    renderPage();
    await screen.findByText("Alice Admin");
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    await screen.findByText("Bob Basic");
    await deleteBob();
    await waitFor(() => expect(listUrls(api).at(-1)).toContain("page=1&"));
  });

  test("a header toggles the sort, and the choice is remembered", async () => {
    const api = stubApi(list(() => pageOf([ALICE])));
    const { unmount } = renderPage();
    await screen.findByText("Alice Admin");
    await userEvent.click(screen.getByRole("button", { name: "Email" }));
    await waitFor(() => expect(listUrls(api).at(-1)).toContain("sort=email"));
    await userEvent.click(screen.getByRole("button", { name: "Email" }));
    await waitFor(() => expect(listUrls(api).at(-1)).toContain("sort=-email"));
    unmount();

    renderPage();
    await waitFor(() => expect(screen.getByRole("columnheader", { name: "Email" })).toHaveAttribute("aria-sort", "descending"));
  });

  test("the name, email and role filters reach the API and can be cleared", async () => {
    const api = stubApi(list(() => pageOf([ALICE])));
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Alice Admin");

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.type(screen.getByRole("textbox", { name: "Name" }), "ali");
    await user.type(screen.getByRole("textbox", { name: "Email" }), "aleph");
    await user.click(screen.getByRole("combobox", { name: "Role" }));
    await user.click(await screen.findByRole("option", { name: "Regular user" }));
    await waitFor(() => expect(listUrls(api).at(-1)).toContain("name=ali&email=aleph&role=USER"));
    expect(screen.getByRole("button", { name: /^Filters/ })).toHaveTextContent("3");

    await user.click(screen.getByLabelText("Clear name filter"));
    await user.click(screen.getByLabelText("Clear email filter"));
    await user.click(screen.getByLabelText("Clear role filter"));
    await waitFor(() => expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument());
    await waitFor(() => expect(listUrls(api).at(-1)).not.toMatch(/name=|email=|role=/));
  });
});
