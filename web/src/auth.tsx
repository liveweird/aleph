/* eslint-disable react-refresh/only-export-components */
// -- the auth store helpers (notifyAuthChange and friends) live beside the route guards on purpose; a mixed file opts out of fast-refresh, which is fine for this rarely-edited module
import { useSyncExternalStore, type ReactElement } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import type { QueryClient } from "@tanstack/react-query";
import { getSessionId, getToken, SESSION_KEY } from "./api/session";

const listeners = new Set<() => void>();
const lifecycleListeners = new Set<() => void>();

/** A storage event of another tab that touched the session (a `null` key is `localStorage.clear()`). */
const isSessionEvent = (event: StorageEvent) => event.key === SESSION_KEY || event.key === null;

function subscribeAuthChanges(cb: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (isSessionEvent(event)) cb();
  };
  window.addEventListener("storage", onStorage);
  listeners.add(cb);
  return () => {
    window.removeEventListener("storage", onStorage);
    listeners.delete(cb);
  };
}

export function notifyAuthChange(): void {
  [...listeners].forEach((cb) => cb());
  // A lifecycle callback may dispose a store and subscribe its replacement. Iterate a
  // snapshot so that replacement belongs to the new session rather than this notification.
  [...lifecycleListeners].forEach((cb) => cb());
}

/** The sign-in/sign-out boundary: consumers use it to discard state owned by the former session. */
export function subscribeAuthLifecycle(cb: () => void): () => void {
  let sessionId = getSessionId();
  const onStorage = (event: StorageEvent) => {
    if (!isSessionEvent(event)) return;
    const next = getSessionId();
    if (next === sessionId) return;
    sessionId = next;
    cb();
  };
  window.addEventListener("storage", onStorage);
  lifecycleListeners.add(cb);
  return () => {
    window.removeEventListener("storage", onStorage);
    lifecycleListeners.delete(cb);
  };
}

/**
 * Clears the whole query cache at every auth boundary — the lifecycle fires from the
 * transport's 401 (`api/http.ts`), `Login.tsx` and another tab's sign-in or sign-out, so cached
 * data from a former session can never leak into the next one via a query that hasn't refetched
 * yet. Call once, right after the QueryClient is constructed (`main.tsx`); the explicit
 * sign-out's own `queryClient.clear()` (`UserMenu.tsx`) stays in place too — a harmless double.
 */
export function bindQueryCacheToAuthBoundary(client: QueryClient): () => void {
  return subscribeAuthLifecycle(() => client.clear());
}

let pendingSignedOutBanner = false;

export function flagSignedOut(): void {
  pendingSignedOutBanner = true;
}

/** One-shot read of the signed-out banner flag. */
export function consumeSignedOut(): boolean {
  const pending = pendingSignedOutBanner;
  pendingSignedOutBanner = false;
  return pending;
}

function useIsAuthenticated(): boolean {
  return useSyncExternalStore(subscribeAuthChanges, getToken, () => null) !== null;
}

type LocationStateWithFrom = {
  from?: { pathname?: unknown; search?: unknown; hash?: unknown };
} | null;

/** Restore only a router-created, root-relative app location. */
export function internalReturnLocation(state: unknown): string {
  const from = (state as LocationStateWithFrom)?.from;
  const pathname = from?.pathname;
  if (typeof pathname !== "string" || !pathname.startsWith("/") || pathname.startsWith("//") || pathname.includes("\\")) {
    return "/";
  }
  const search = typeof from?.search === "string" && (from.search === "" || from.search.startsWith("?"))
    ? from.search
    : "";
  const hash = typeof from?.hash === "string" && (from.hash === "" || from.hash.startsWith("#"))
    ? from.hash
    : "";
  return `${pathname}${search}${hash}`;
}

export function RequireAuth(): ReactElement {
  const isAuthenticated = useIsAuthenticated();
  const location = useLocation();
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return <Outlet />;
}

export function RedirectIfAuthed({ children }: { children: ReactElement }): ReactElement {
  const isAuthenticated = useIsAuthenticated();
  const location = useLocation();
  if (isAuthenticated) {
    return <Navigate to={internalReturnLocation(location.state)} replace />;
  }
  return children;
}
