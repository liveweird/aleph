import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { APP_VERSION } from "../changelog/version";
import { getToken, persistSession } from "../api/session";
import { consumeSignedOut } from "../auth";
import i18n from "../i18n";
import { loginResponse, userResponse } from "../test/fixtures";
import { act, renderWithProviders, screen, waitFor, within } from "../test/render";
import UserMenu from "./UserMenu";

function stubFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response> | undefined) {
  const mock = vi.fn((url: string, init?: RequestInit) =>
    Promise.resolve(handler(url, init) ?? new Response(null, { status: 204 })),
  );
  vi.stubGlobal("fetch", mock);
  return mock;
}

const identity = (url: string) => (url === "/api/v1/users/7" ? Response.json(userResponse()) : undefined);

function renderMenu() {
  return renderWithProviders(
    <Routes>
      <Route path="/" element={<UserMenu />} />
      <Route path="/login" element={<p>login page</p>} />
    </Routes>,
  );
}

async function openMenu() {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: /Account menu$/ }));
  return user;
}

describe("UserMenu", () => {
  beforeEach(() => persistSession(loginResponse({ roles: ["ADMIN"] })));

  afterEach(() => {
    vi.unstubAllGlobals();
    consumeSignedOut();
    document.documentElement.removeAttribute("data-mantine-color-scheme");
  });

  test("shows the signed-in identity from GET /users/{id} with the admin marker", async () => {
    stubFetch(identity);
    renderMenu();
    await openMenu();
    expect(await screen.findByText("alice@aleph.local")).toBeInTheDocument();
    expect(screen.getAllByText("Alice Admin").length).toBeGreaterThan(0);
    expect(screen.getByText("Admin")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Changelog/ })).toHaveAttribute("href", "/changelog");
    expect(screen.getByRole("menuitem", { name: "Change password" })).toHaveAttribute("href", "/change-password");
  });

  test("names the trigger by its visible text: the user's name first, the initials as CSS content", async () => {
    stubFetch(identity);
    renderMenu();
    const trigger = await screen.findByRole("button", { name: "Alice Admin – Account menu" });
    expect(trigger.querySelector("[data-initials]")).toHaveAttribute("data-initials", "AA");
    expect(screen.queryByText("AA")).not.toBeInTheDocument();
  });

  test("before the identity loads the trigger is the plain Account menu; a regular user has no marker", async () => {
    persistSession(loginResponse());
    stubFetch(() => undefined);
    renderMenu();
    const trigger = screen.getByRole("button", { name: "Account menu" });
    expect(trigger.querySelector("[data-initials]")).toBeNull();
    await openMenu();
    expect(await screen.findByRole("menuitem", { name: /Changelog/ })).toBeInTheDocument();
    expect(screen.queryByText("Admin")).not.toBeInTheDocument();
  });

  test("the changelog item loses its badge once this version has been seen", async () => {
    localStorage.setItem("aleph.changelog", JSON.stringify({ seenVersion: APP_VERSION }));
    stubFetch(() => undefined);
    renderMenu();
    expect(screen.queryByTitle("What's new")).not.toBeInTheDocument();
    await openMenu();
    expect(await screen.findByRole("menuitem", { name: "Changelog" })).toBeInTheDocument();
    expect(screen.queryByText("New")).not.toBeInTheDocument();
  });

  test.each([
    ["saved", () => new Response(null, { status: 204 })],
    ["refused, which changes nothing here", () => new Response(null, { status: 500 })],
  ])("lists every language by its native name; a pick switches the UI and is %s", async (_name, answer) => {
    const mock = stubFetch((url) => (url.endsWith("/language") ? answer() : identity(url)));
    renderMenu();
    const user = await openMenu();
    expect(await screen.findByRole("menuitem", { name: "English" })).toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Polski" }));
    expect(i18n.resolvedLanguage).toBe("pl");
    await waitFor(() => {
      const call = mock.mock.calls.find(([url]) => url === "/api/v1/users/7/language");
      expect(call?.[1]?.method).toBe("PUT");
      expect(JSON.parse(call![1]!.body as string)).toEqual({ language: "pl" });
    });
  });

  test("without a session no identity fetch and no language save happen", async () => {
    localStorage.clear();
    const mock = stubFetch(() => undefined);
    renderMenu();
    const user = await openMenu();
    await user.click(await screen.findByRole("menuitem", { name: "Polski" }));
    expect(i18n.resolvedLanguage).toBe("pl");
    expect(mock).not.toHaveBeenCalled();
  });

  test("the colour scheme is a named group of menu radio items; a pick leaves the menu open", async () => {
    stubFetch(() => undefined);
    renderMenu();
    const user = await openMenu();
    const group = await screen.findByRole("group", { name: "Theme" });
    const choice = (name: string) => within(group).getByRole("menuitemradio", { name });
    const checked = (name: string) => choice(name).getAttribute("aria-checked");
    // The test provider starts light; the app starts on System.
    expect(checked("Light")).toBe("true");

    await user.click(choice("Dark"));
    await waitFor(() => expect(document.documentElement.getAttribute("data-mantine-color-scheme")).toBe("dark"));
    expect(checked("Dark")).toBe("true");
    expect(checked("Light")).toBe("false");
    expect(screen.getByRole("menuitem", { name: "Sign out" })).toBeInTheDocument();
  });

  test("the keyboard opens the menu on its first item and reaches the colour scheme", async () => {
    stubFetch(() => undefined);
    renderMenu();
    const user = userEvent.setup();
    screen.getByRole("button", { name: /Account menu$/ }).focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByRole("menuitem", { name: "English" })).toHaveFocus());

    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(document.documentElement.getAttribute("data-mantine-color-scheme")).toBe("dark"));
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  test("the menu holds nothing but items, separators, labels and the theme group", async () => {
    stubFetch(() => undefined);
    renderMenu();
    await openMenu();
    const menu = await screen.findByRole("menu");
    expect(menu.querySelector('[role="presentation"], [role="radiogroup"], input')).toBeNull();
  });

  test("Sign out clears the session and lands on the login route", async () => {
    stubFetch(() => undefined);
    renderMenu();
    const user = await openMenu();
    await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));
    expect(await screen.findByText("login page")).toBeInTheDocument();
    expect(getToken()).toBeNull();
    expect(consumeSignedOut()).toBe(true);
  });

  test("a sign-out overtaken by another sign-in leaves the new session alone", async () => {
    let answer!: (response: Response) => void;
    const mock = stubFetch((url) =>
      url === "/api/v1/logout" ? new Promise<Response>((resolve) => (answer = resolve)) : undefined,
    );
    renderMenu();
    const user = await openMenu();
    await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));
    await waitFor(() => expect(mock.mock.calls.some(([url]) => url === "/api/v1/logout")).toBe(true));

    persistSession(loginResponse({ token: "token-2", sessionId: "session-2" }));
    await act(async () => {
      answer(new Response(null, { status: 204 }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(getToken()).toBe("token-2");
    expect(screen.queryByText("login page")).not.toBeInTheDocument();
    expect(consumeSignedOut()).toBe(false);
  });
});
