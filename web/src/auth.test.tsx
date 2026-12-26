import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import { Route, Routes, useLocation } from "react-router-dom";
import { QueryClient } from "@tanstack/react-query";
import { renderWithProviders, screen } from "./test/render";
import { loginResponse } from "./test/fixtures";
import { clearSession, persistSession, SESSION_KEY } from "./api/session";
import {
  RedirectIfAuthed,
  RequireAuth,
  bindQueryCacheToAuthBoundary,
  consumeSignedOut,
  flagSignedOut,
  internalReturnLocation,
  notifyAuthChange,
} from "./auth";

function Secret() {
  const location = useLocation();
  return <div>secret page <output>{location.pathname + location.search + location.hash}</output></div>;
}

function TestRoutes() {
  return (
    <Routes>
      <Route path="/" element={<div>home page</div>} />
      <Route path="/login" element={<RedirectIfAuthed><div>login page</div></RedirectIfAuthed>} />
      <Route element={<RequireAuth />}>
        <Route path="/secret" element={<Secret />} />
      </Route>
    </Routes>
  );
}

/** What a browser fires in THIS tab when another tab writes `key`. */
const storageEvent = (key: string | null) => act(() => void window.dispatchEvent(new StorageEvent("storage", { key })));

describe("route guards", () => {
  test("RequireAuth redirects an anonymous visitor to /login", () => {
    renderWithProviders(<TestRoutes />, { route: "/secret" });
    expect(screen.getByText("login page")).toBeInTheDocument();
  });

  test("restores the complete internal deep link after authentication", () => {
    renderWithProviders(<TestRoutes />, { route: "/secret?a=_b#c" });
    expect(screen.getByText("login page")).toBeInTheDocument();

    act(() => {
      persistSession(loginResponse());
      notifyAuthChange();
    });

    expect(screen.getByText("/secret?a=_b#c")).toBeInTheDocument();
  });

  test("RequireAuth renders the outlet for an authenticated visitor", () => {
    persistSession(loginResponse());
    renderWithProviders(<TestRoutes />, { route: "/secret" });
    expect(screen.getByText("secret page")).toBeInTheDocument();
  });

  test("RedirectIfAuthed bounces an authenticated visitor off /login", () => {
    persistSession(loginResponse());
    renderWithProviders(<TestRoutes />, { route: "/login" });
    expect(screen.getByText("home page")).toBeInTheDocument();
  });

  test("another tab's sign-out reaches this one; an unrelated key changes nothing", () => {
    persistSession(loginResponse());
    renderWithProviders(<TestRoutes />, { route: "/secret" });

    localStorage.removeItem(SESSION_KEY);
    storageEvent("aleph.lang");
    expect(screen.getByText("secret page")).toBeInTheDocument();
    storageEvent(SESSION_KEY);
    expect(screen.getByText("login page")).toBeInTheDocument();
  });

  test.each([
    [null, "/"],
    [{ from: { pathname: 5 } }, "/"],
    [{ from: { pathname: "elsewhere" } }, "/"],
    [{ from: { pathname: "//example.invalid/steal" } }, "/"],
    [{ from: { pathname: "/a\\b" } }, "/"],
    [{ from: { pathname: "/a", search: "x=1", hash: "h" } }, "/a"],
    [{ from: { pathname: "/a", search: "?x=1", hash: "#h" } }, "/a?x=1#h"],
  ])("the return location of %j is %s", (state, expected) => {
    expect(internalReturnLocation(state)).toBe(expected);
  });

  test("the signed-out flag is one-shot", () => {
    flagSignedOut();
    expect(consumeSignedOut()).toBe(true);
    expect(consumeSignedOut()).toBe(false);
  });
});

describe("bindQueryCacheToAuthBoundary", () => {
  const seeded = () => {
    const client = new QueryClient();
    client.setQueryData(["thing"], "former");
    return client;
  };

  test("clears the query cache on an auth change, and stops once unsubscribed", () => {
    const client = seeded();
    const unsubscribe = bindQueryCacheToAuthBoundary(client);
    notifyAuthChange();
    expect(client.getQueryData(["thing"])).toBeUndefined();

    unsubscribe();
    client.setQueryData(["thing"], "again");
    notifyAuthChange();
    expect(client.getQueryData(["thing"])).toBe("again");
  });

  test("another tab replacing the session clears it; anything else keeps it", () => {
    persistSession(loginResponse());
    const client = seeded();
    const spy = vi.spyOn(client, "clear");
    const unsubscribe = bindQueryCacheToAuthBoundary(client);

    storageEvent("aleph.lang");
    storageEvent(SESSION_KEY);
    expect(spy).not.toHaveBeenCalled();

    persistSession(loginResponse({ sessionId: "session-2" }));
    storageEvent(SESSION_KEY);
    expect(spy).toHaveBeenCalledTimes(1);

    clearSession();
    storageEvent(null);
    expect(spy).toHaveBeenCalledTimes(2);
    unsubscribe();
  });
});
