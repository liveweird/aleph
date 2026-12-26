import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { getToken, persistSession } from "../api/session";
import { consumeSignedOut } from "../auth";
import i18n from "../i18n";
import { loginResponse, userResponse } from "../test/fixtures";
import { act, renderWithProviders, screen, waitFor } from "../test/render";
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

  afterEach(async () => {
    vi.unstubAllGlobals();
    consumeSignedOut();
    document.documentElement.removeAttribute("data-mantine-color-scheme");
    await i18n.changeLanguage("en");
  });

  test("shows the signed-in identity from GET /users/{id} with the admin marker", async () => {
    stubFetch(identity);
    renderMenu();
    await openMenu();
    expect(await screen.findByText("alice@aleph.local")).toBeInTheDocument();
    expect(screen.getAllByText("Alice Admin").length).toBeGreaterThan(0);
    expect(screen.getByText("Admin")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Changelog/ })).toHaveAttribute("href", "/changelog");
    expect(screen.queryByRole("menuitem", { name: "Change password" })).not.toBeInTheDocument();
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
    localStorage.setItem("aleph.changelog", JSON.stringify({ seenVersion: "0.1.0" }));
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

  test("the theme control switches the colour scheme without closing the menu", async () => {
    stubFetch(() => undefined);
    renderMenu();
    const user = await openMenu();
    expect(await screen.findByRole("radiogroup", { name: "Theme" })).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Dark" }));
    await waitFor(() =>
      expect(document.documentElement.getAttribute("data-mantine-color-scheme")).toBe("dark"),
    );
    expect(screen.getByRole("menuitem", { name: "Sign out" })).toBeInTheDocument();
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
