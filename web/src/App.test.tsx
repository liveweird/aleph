import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { persistSession, getToken } from "./api/session";
import { consumeSignedOut } from "./auth";
import { APP_VERSION } from "./changelog/version";
import { loginResponse, repositoryResponse, userResponse } from "./test/fixtures";
import { mockFetch } from "./test/http";
import { fireEvent, renderWithProviders, screen, waitFor, within } from "./test/render";

const api = () =>
  mockFetch([
    { match: "/api/v1/repositories", respond: () => Response.json({ items: [repositoryResponse()], page: 1, pageSize: 20, total: 1 }) },
    { match: "/api/v1/repositories/3", respond: () => Response.json(repositoryResponse()) },
    {
      match: "/api/v1/repositories/3/index-jobs",
      respond: () => Response.json({ items: [], page: 1, pageSize: 20, total: 0 }),
    },
    { match: "/api/v1/users", respond: () => Response.json({ items: [], page: 1, pageSize: 20, total: 0 }) },
    { match: "/api/v1/users/7", respond: () => Response.json(userResponse()) },
    { method: "POST", match: "/api/v1/login", respond: () => Response.json(loginResponse()) },
    { method: "POST", match: "/api/v1/logout", respond: () => new Response(null, { status: 204 }) },
  ]);

const renderApp = (route: string) => renderWithProviders(<App />, { route });

describe("App shell", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", api());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    consumeSignedOut();
  });

  describe("when authenticated", () => {
    beforeEach(() => persistSession(loginResponse({ roles: ["ADMIN"] })));

    test("renders the brand and the honest empty Home page", async () => {
      renderApp("/");
      expect(await screen.findByRole("heading", { level: 2, name: "Home" })).toBeInTheDocument();
      expect(screen.getByText("Aleph")).toBeInTheDocument();
      expect(screen.getByText("No repository has been analysed yet.")).toBeInTheDocument();
      expect(screen.getByText("Analysis is not available in this version.")).toBeInTheDocument();
      // All an administrator can do yet is register repositories.
      expect(within(screen.getByRole("main")).getByRole("link", { name: "Add repositories" })).toHaveAttribute("href", "/repositories");
      expect(within(screen.getByRole("main")).queryByRole("button")).not.toBeInTheDocument();
    });

    test("the sidebar lists only pages that exist, with the current one marked", async () => {
      renderApp("/");
      const workspace = await screen.findByRole("group", { name: "Workspace" });
      const home = within(workspace).getByRole("link", { name: "Home" });
      expect(home).toHaveAttribute("href", "/");
      expect(home).toHaveAttribute("aria-current", "page");
      const administration = screen.getByRole("group", { name: "Administration" });
      expect(within(administration).getByRole("link", { name: "Users" })).toHaveAttribute("href", "/users");
      // Changing the password belongs to the account menu, not to the sidebar.
      expect(screen.queryByRole("link", { name: "Change password" })).not.toBeInTheDocument();
    });

    test("a regular user sees no administration section, and /users sends them home", async () => {
      persistSession(loginResponse());
      renderApp("/users");
      expect(await screen.findByRole("heading", { level: 2, name: "Home" })).toBeInTheDocument();
      expect(screen.queryByRole("group", { name: "Administration" })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Users" })).not.toBeInTheDocument();
      // Repositories are everyone's to read; adding them is not, so Home offers nothing.
      expect(screen.getByRole("link", { name: "Repositories" })).toHaveAttribute("href", "/repositories");
      expect(within(screen.getByRole("main")).queryByRole("link")).not.toBeInTheDocument();
    });

    test.each([
      ["/repositories", "Repositories"],
      ["/repositories/3", "Shop"],
      ["/repositories/3/elements", "Shop"],
      ["/repositories/3/co-changes", "Shop"],
      ["/repositories/3/files", "Shop"],
      ["/users", "Users"],
      ["/users/new", "New user"],
      ["/users/7/edit", "Edit user"],
      ["/change-password", "Change password"],
    ])("%s is a page of the shell", async (route, title) => {
      renderApp(route);
      expect(await screen.findByRole("heading", { level: 2, name: title })).toBeInTheDocument();
    });

    test("the skip link moves the focus to the content and leaves the fragment of the address", async () => {
      // A query, or an element's keys, stand in the fragment.
      renderApp("/repositories/3/elements#query=x");
      const skip = await screen.findByRole("link", { name: "Skip to main content" });
      // Not followed: the browser would put `#main-content` where that fragment is.
      expect(fireEvent.click(skip)).toBe(false);
      expect(screen.getByRole("main")).toHaveFocus();
    });

    test("the navbar version stamp links to the changelog, where the what's-new dot clears", async () => {
      const user = userEvent.setup();
      renderApp("/");
      expect(await screen.findByTitle("What's new")).toBeInTheDocument();
      await user.click(screen.getByRole("link", { name: new RegExp(`v${APP_VERSION.replace(/\./g, "\\.")}`) }));
      expect(await screen.findByRole("heading", { level: 2, name: "Changelog" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
      await waitFor(() => expect(screen.queryByTitle("What's new")).not.toBeInTheDocument());
    });

    test("the burger toggles the mobile navigation, and a link closes it", async () => {
      const user = userEvent.setup();
      renderApp("/changelog");
      // Hidden by CSS at the test viewport's width, so it is found by its label rather than its role.
      const burger = await screen.findByLabelText("Navigation menu");
      await user.click(burger);
      expect(burger.querySelector("[data-opened]")).not.toBeNull();
      await user.click(screen.getByRole("link", { name: "Home" }));
      expect(burger.querySelector("[data-opened]")).toBeNull();
    });

    test.each(["/nowhere", "/users/7"])("%s is the not-found page inside the shell", async (route) => {
      renderApp(route);
      expect(await screen.findByRole("heading", { level: 2, name: "Page not found" })).toBeInTheDocument();
      expect(screen.getByRole("group", { name: "Workspace" })).toBeInTheDocument();
    });

    test("/login bounces to Home", async () => {
      renderApp("/login");
      expect(await screen.findByRole("heading", { level: 2, name: "Home" })).toBeInTheDocument();
    });
  });

  test("a protected route redirects to sign-in, and signing in and out round-trips", async () => {
    const user = userEvent.setup();
    renderApp("/changelog");
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByText("You've been signed out.")).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Email"), "alice@aleph.local");
    await user.type(screen.getByLabelText("Password"), "correct-horse");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("heading", { level: 2, name: "Changelog" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Account menu$/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));
    expect(await screen.findByText("You've been signed out.")).toBeInTheDocument();
    expect(getToken()).toBeNull();
  });

  test("a 401 from any request lands on sign-in with the signed-out banner", async () => {
    persistSession(loginResponse());
    vi.stubGlobal(
      "fetch",
      mockFetch([{ match: "/api/v1/users/7", respond: () => new Response(null, { status: 401 }) }]),
    );
    renderApp("/");
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(await screen.findByText("You've been signed out.")).toBeInTheDocument();
  });
});
