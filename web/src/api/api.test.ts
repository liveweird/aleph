import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { jsonResponse } from "../test/http";
import { loginResponse } from "../test/fixtures";
import {
  anySignal,
  ApiError,
  authedFetch,
  buildQuery,
  isTimeoutError,
  jsonRequest,
  ownsCurrentSession,
  safeJson,
  sessionBoundary,
  shouldRetryQuery,
  timeoutSignal,
  voidRequest,
} from "./http";
import { login, logout } from "./auth";
import {
  SESSION_KEY,
  clearSession,
  getSessionId,
  getToken,
  getUserId,
  isAdmin,
  persistSession,
} from "./session";
import { consumeSignedOut } from "../auth";
import i18n from "../i18n";

const SESSION = loginResponse({ roles: ["ADMIN"] });
const NEXT_SESSION = loginResponse({ token: "token-2", sessionId: "session-2", userId: 8 });

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const fetchMock = () => fetch as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  consumeSignedOut();
});

describe("session", () => {
  test("persistSession stores one record; clearSession removes it", () => {
    persistSession(SESSION);
    expect(getToken()).toBe("token-1");
    expect(getSessionId()).toBe("session-1");
    expect(getUserId()).toBe(7);
    expect(isAdmin()).toBe(true);
    expect(JSON.parse(localStorage.getItem(SESSION_KEY)!)).toEqual({
      token: "token-1",
      sessionId: "session-1",
      userId: 7,
      roles: ["ADMIN"],
    });

    clearSession();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(getToken()).toBeNull();
    expect(getSessionId()).toBeNull();
    expect(getUserId()).toBeNull();
    expect(isAdmin()).toBe(false);
  });

  test("persistSession applies the user's stored language to the UI", async () => {
    persistSession(loginResponse({ language: "pl" }));
    await vi.waitFor(() => expect(i18n.resolvedLanguage).toBe("pl"));
    expect(localStorage.getItem("aleph.lang")).toBe("pl");
  });

  test.each([
    ["not JSON", "{not json"],
    ["a JSON null", "null"],
    ["no token", JSON.stringify({ sessionId: "s", userId: 1, roles: [] })],
    ["no sessionId", JSON.stringify({ token: "t", userId: 1, roles: [] })],
    ["no userId", JSON.stringify({ token: "t", sessionId: "s", roles: [] })],
    ["no roles", JSON.stringify({ token: "t", sessionId: "s", userId: 1 })],
  ])("a stored session with %s reads as signed out", (_name, stored) => {
    localStorage.setItem(SESSION_KEY, stored);
    expect(getToken()).toBeNull();
    expect(getSessionId()).toBeNull();
    expect(isAdmin()).toBe(false);
  });

  test("an unknown role grants nothing", () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ token: "t", sessionId: "s", userId: 1, roles: ["SUPERUSER"] }));
    expect(isAdmin()).toBe(false);
  });

  test("a boundary captured before a sign-out or another sign-in no longer owns the session", () => {
    persistSession(SESSION);
    const beforeSignOut = sessionBoundary();
    expect(ownsCurrentSession(beforeSignOut)).toBe(true);
    clearSession();
    persistSession(SESSION);
    expect(ownsCurrentSession(beforeSignOut)).toBe(false);

    const beforeReplacement = sessionBoundary();
    // Another tab signed in: the record changes without this tab clearing anything.
    persistSession(NEXT_SESSION);
    expect(ownsCurrentSession(beforeReplacement)).toBe(false);
  });
});

describe("ApiError and helpers", () => {
  test("type, detail and instance surface RFC 7807 fields when present", () => {
    const err = new ApiError(409, { type: "urn:x", title: "Conflict", status: 409, detail: "Duplicate", instance: "/x" });
    expect(err.status).toBe(409);
    expect(err.type).toBe("urn:x");
    expect(err.detail).toBe("Duplicate");
    expect(err.instance).toBe("/x");
    expect(new ApiError(500, null).type).toBeUndefined();
    expect(new ApiError(500, { type: 42 }).type).toBeUndefined();
  });

  test("retryAfter is the header's seconds, and nothing where it says none", () => {
    const after = (value: string) => new ApiError(429, null, new Headers({ "Retry-After": value })).retryAfter;
    expect(after("7")).toBe(7);
    expect(after("Wed, 21 Oct 2026 07:28:00 GMT")).toBeUndefined();
    expect(new ApiError(429, null, new Headers()).retryAfter).toBeUndefined();
    expect(new ApiError(429, null).retryAfter).toBeUndefined();
  });

  test("shouldRetryQuery never retries a 4xx other than 429 and caps transient retries at two", () => {
    expect(shouldRetryQuery(0, new ApiError(403, null))).toBe(false);
    expect(shouldRetryQuery(0, new ApiError(400, null))).toBe(false);
    expect(shouldRetryQuery(0, new ApiError(429, null))).toBe(true);
    expect(shouldRetryQuery(0, new ApiError(500, null))).toBe(true);
    expect(shouldRetryQuery(1, new Error("network"))).toBe(true);
    expect(shouldRetryQuery(2, new Error("network"))).toBe(false);
  });

  test("buildQuery keeps only the parameters that have a value", () => {
    expect(buildQuery({ page: 0, name: "", role: undefined, email: "a&b" })).toBe("page=0&email=a%26b");
  });

  test("safeJson returns null for a non-JSON body", async () => {
    expect(await safeJson(new Response("<html>", { status: 502 }))).toBeNull();
    expect(await safeJson(jsonResponse(400, { a: 1 }))).toEqual({ a: 1 });
  });

  test("isTimeoutError matches only the transport deadline rejection", () => {
    expect(isTimeoutError(new DOMException("t", "TimeoutError"))).toBe(true);
    expect(isTimeoutError(new Error("t"))).toBe(false);
  });

  test("timeoutSignal is an AbortSignal where supported, else absent", () => {
    expect(timeoutSignal()).toBeInstanceOf(AbortSignal);
    vi.stubGlobal("AbortSignal", {});
    expect(timeoutSignal()).toBeUndefined();
  });

  test("anySignal drops undefined entries: none, one, and an already-aborted input", () => {
    expect(anySignal(undefined, undefined)).toBeUndefined();

    const solo = new AbortController();
    expect(anySignal(undefined, solo.signal)).toBe(solo.signal);

    const already = new AbortController();
    already.abort("stale");
    const combined = anySignal(already.signal, new AbortController().signal);
    expect(combined?.aborted).toBe(true);
    expect(combined?.reason).toBe("stale");
  });

  test.each(["native", "fallback"])("anySignal aborts the result with the first reason (%s)", (mode) => {
    // Without `AbortSignal.any` the composition is built by hand.
    if (mode === "fallback") vi.stubGlobal("AbortSignal", {});
    const a = new AbortController();
    const b = new AbortController();
    const combined = anySignal(a.signal, b.signal);
    expect(combined?.aborted).toBe(false);
    b.abort("b-reason");
    expect(combined?.aborted).toBe(true);
    expect(combined?.reason).toBe("b-reason");

    const already = new AbortController();
    already.abort("gone");
    expect(anySignal(already.signal, a.signal)?.reason).toBe("gone");
  });
});

describe("authedFetch", () => {
  test("sends the bearer token, and a JSON content type only with a body", async () => {
    persistSession(SESSION);
    fetchMock().mockImplementation(async () => jsonResponse(200, { ok: true }));

    await authedFetch("/api/v1/thing");
    await authedFetch("/api/v1/thing", { method: "PUT", body: "{}" });

    const headers = fetchMock().mock.calls.map(([, init]) => new Headers(init.headers));
    expect(headers[0].get("Authorization")).toBe("Bearer token-1");
    expect(headers[0].get("Content-Type")).toBeNull();
    expect(headers[1].get("Content-Type")).toBe("application/json");
  });

  test("without a session no Authorization header is sent", async () => {
    fetchMock().mockResolvedValueOnce(jsonResponse(200, {}));
    await authedFetch("/api/v1/thing", { headers: { Authorization: "Bearer stale" } });
    expect(new Headers(fetchMock().mock.calls[0][1].headers).get("Authorization")).toBeNull();
  });

  test("a caller signal composes with the deadline rather than replacing it", async () => {
    fetchMock().mockResolvedValueOnce(jsonResponse(200, {}));
    const caller = new AbortController();
    await authedFetch("/api/v1/thing", { signal: caller.signal });
    const sent: AbortSignal = fetchMock().mock.calls[0][1].signal;
    expect(sent).not.toBe(caller.signal);
    caller.abort("caller-cancelled");
    expect(sent.aborted).toBe(true);
  });

  test("a 401 ends the session and flags the signed-out banner, without a second request", async () => {
    persistSession(SESSION);
    fetchMock().mockResolvedValueOnce(jsonResponse(401, {}));

    const res = await authedFetch("/api/v1/thing");

    expect(res.status).toBe(401);
    expect(getToken()).toBeNull();
    expect(consumeSignedOut()).toBe(true);
    expect(fetchMock()).toHaveBeenCalledTimes(1);
  });

  test("a late 401 of a former sign-in leaves the new session alone", async () => {
    persistSession(SESSION);
    const response = deferred<Response>();
    fetchMock().mockReturnValueOnce(response.promise);
    const pending = authedFetch("/api/v1/thing");

    persistSession(NEXT_SESSION);
    response.resolve(jsonResponse(401, {}));
    await pending;

    expect(getToken()).toBe("token-2");
    expect(consumeSignedOut()).toBe(false);
  });

  test("a 403 keeps the session", async () => {
    persistSession(SESSION);
    fetchMock().mockResolvedValueOnce(jsonResponse(403, {}));
    await authedFetch("/api/v1/thing");
    expect(getToken()).toBe("token-1");
  });

  test("an ApiError of a request carries the answer's Retry-After", async () => {
    const spent = () => new Response("{}", { status: 429, headers: { "Retry-After": "3" } });
    vi.stubGlobal("fetch", vi.fn(async () => spent()));
    await expect(jsonRequest("/x")).rejects.toMatchObject({ status: 429, retryAfter: 3 });
    await expect(voidRequest("/x")).rejects.toMatchObject({ retryAfter: 3 });
    vi.unstubAllGlobals();
  });

  test("jsonRequest and voidRequest throw an ApiError carrying the problem body", async () => {
    fetchMock().mockImplementation(async () => jsonResponse(404, { title: "Not Found", status: 404, detail: "gone" }));
    await expect(jsonRequest("/api/v1/thing")).rejects.toMatchObject({ status: 404, detail: "gone" });
    await expect(voidRequest("/api/v1/thing")).rejects.toMatchObject({ status: 404 });
  });
});

describe("login and logout", () => {
  test("login posts the credentials and persists the session", async () => {
    fetchMock().mockResolvedValueOnce(jsonResponse(200, SESSION));
    await login({ email: "a@aleph.local", password: "secret-password" });
    const [url, init] = fetchMock().mock.calls[0];
    expect(url).toBe("/api/v1/login");
    expect(JSON.parse(init.body)).toEqual({ email: "a@aleph.local", password: "secret-password" });
    expect(getToken()).toBe("token-1");
  });

  test("a refused login throws and stores nothing", async () => {
    fetchMock().mockResolvedValueOnce(jsonResponse(401, {}));
    await expect(login({ email: "a@aleph.local", password: "x" })).rejects.toMatchObject({ status: 401 });
    expect(getToken()).toBeNull();
  });

  test("logout revokes the token on the server and clears the session", async () => {
    persistSession(SESSION);
    fetchMock().mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(logout()).resolves.toBe(true);
    const [url, init] = fetchMock().mock.calls[0];
    expect(url).toBe("/api/v1/logout");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer token-1");
    expect(getToken()).toBeNull();
  });

  test("an unreachable server does not block the local sign-out", async () => {
    persistSession(SESSION);
    fetchMock().mockRejectedValueOnce(new Error("offline"));
    await expect(logout()).resolves.toBe(true);
    expect(getToken()).toBeNull();
  });

  test("without a session logout sends nothing", async () => {
    await expect(logout()).resolves.toBe(true);
    expect(fetchMock()).not.toHaveBeenCalled();
  });

  test("a logout that completes after another sign-in leaves the new session alone", async () => {
    persistSession(SESSION);
    const response = deferred<Response>();
    fetchMock().mockReturnValueOnce(response.promise);
    const pending = logout();

    persistSession(NEXT_SESSION);
    response.resolve(new Response(null, { status: 204 }));

    await expect(pending).resolves.toBe(false);
    expect(getToken()).toBe("token-2");
  });
});
