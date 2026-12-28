// Transport — authedFetch, the session boundary, ApiError, and the shared JSON helpers
// (session state lives in ./session).

import { flagSignedOut, notifyAuthChange } from "../auth";
import { clearSession, getClearSessionGeneration, getSessionId, getToken } from "./session";

export const API_BASE = import.meta.env.VITE_API_BASE ?? "";

// Every request gets a deadline — without one a hung response leaves the promise pending
// forever, with buttons stuck in their loading state and no error ever shown.
const REQUEST_TIMEOUT_MS = 30_000;

/**
 * The default per-request deadline: rejects the fetch with a "TimeoutError" DOMException
 * after 30 s. Callers may ADD their own `signal` (via `init.signal`) — it composes with this
 * deadline through `anySignal`, it never replaces it. Feature-detected because happy-dom
 * (tests) lacks AbortSignal.timeout.
 */
export function timeoutSignal(): AbortSignal | undefined {
  return typeof AbortSignal.timeout === "function"
    ? AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    : undefined;
}

/**
 * Composes zero or more possibly-undefined abort signals into one: undefined entries are
 * dropped, zero survivors yield undefined, one survivor is returned as-is, and two or more are
 * combined via the native `AbortSignal.any` where available, else a manual fallback (happy-dom
 * lacks `AbortSignal.any`) — a fresh `AbortController` aborted immediately if an input is
 * already aborted, otherwise by the first `abort` listener to fire, forwarding its `reason`.
 */
export function anySignal(...signals: (AbortSignal | undefined)[]): AbortSignal | undefined {
  const present = signals.filter((s): s is AbortSignal => s != null);
  if (present.length === 0) return undefined;
  if (present.length === 1) return present[0];
  if (typeof AbortSignal.any === "function") return AbortSignal.any(present);

  const controller = new AbortController();
  const already = present.find((s) => s.aborted);
  if (already) {
    controller.abort(already.reason);
    return controller.signal;
  }
  // Every listener is removed once any input fires, so a long-lived caller signal reused across
  // many requests never accumulates listeners from requests that already ended.
  const listeners = new Map<AbortSignal, () => void>();
  for (const s of present) {
    listeners.set(s, () => {
      for (const [other, listener] of listeners) other.removeEventListener("abort", listener);
      controller.abort(s.reason);
    });
  }
  for (const [s, listener] of listeners) s.addEventListener("abort", listener);
  return controller.signal;
}

/** True for the transport deadline's rejection — the server did not answer in time. */
export function isTimeoutError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "TimeoutError";
}

type SessionBoundary = {
  sessionId: string | null;
  clearGeneration: number;
};

/**
 * Snapshot of the sign-in a caller belongs to — capture it BEFORE an await and recheck with
 * `ownsCurrentSession` afterward, so a late completion (a 401, a logout's revoke, …) can tell
 * whether it still belongs to the CURRENT session or to one a sign-out or a new sign-in has
 * since replaced. `sessionId` is the login response's own identifier, not a credential.
 */
export function sessionBoundary(): SessionBoundary {
  return { sessionId: getSessionId(), clearGeneration: getClearSessionGeneration() };
}

export function ownsCurrentSession(owner: SessionBoundary): boolean {
  const current = sessionBoundary();
  return owner.clearGeneration === current.clearGeneration && owner.sessionId === current.sessionId;
}

/**
 * The token is opaque and there is no refresh: a 401 means the session is over. It ends the
 * local session only when the request still belongs to it — a response from before a sign-out
 * or another sign-in must not touch the new session.
 */
export async function authedFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const owner = sessionBoundary();
  const res = await sendWithToken(path, init, getToken());
  if (res.status === 401 && ownsCurrentSession(owner)) {
    clearSession();
    flagSignedOut();
    notifyAuthChange();
  }
  return res;
}

function sendWithToken(path: string, init: RequestInit, token: string | null): Promise<Response> {
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  else headers.delete("Authorization");
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return fetch(`${API_BASE}${path}`, { ...init, headers, signal: anySignal(timeoutSignal(), init.signal ?? undefined) });
}

export class ApiError extends Error {
  status: number;
  body: unknown;
  /** The `Retry-After` header in seconds, when the answer carried one. The date form is not read: the server sends none. */
  retryAfter: number | undefined;
  constructor(status: number, body: unknown, headers?: Headers) {
    super(`API ${status}`);
    this.status = status;
    this.body = body;
    const wait = headers?.get("Retry-After");
    this.retryAfter = wait && /^\d+$/.test(wait) ? Number(wait) : undefined;
  }

  /** The RFC 7807 `type` URI, when the problem body carried one. */
  get type(): string | undefined {
    return this.problemField("type");
  }

  /** The RFC 7807 `detail` string, when the problem body carried one. */
  get detail(): string | undefined {
    return this.problemField("detail");
  }

  /** The RFC 7807 `instance` path, when the problem body carried one. */
  get instance(): string | undefined {
    return this.problemField("instance");
  }

  private problemField(field: "type" | "detail" | "instance"): string | undefined {
    const value = (this.body as Record<string, unknown> | null)?.[field];
    return typeof value === "string" ? value : undefined;
  }
}

/**
 * The QueryClient's retry policy (wired in main.tsx): never retry a 4xx — the server's answer
 * won't change, and retrying only delays the error UI — EXCEPT a 429, which clears by waiting.
 * A 429 and the transient failures (network, timeout, 5xx) are retried at most twice.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  return failureCount < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 429);
}

/** A query string from the parameters that have a value; `undefined` and `""` are left out. A list repeats its key. */
export function buildQuery(params: Record<string, string | number | boolean | readonly string[] | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") continue;
    for (const one of Array.isArray(value) ? value : [value]) search.append(key, String(one));
  }
  return search.toString();
}

export async function safeJson(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * The two standard wrapper shapes: every ordinary endpoint wrapper is one call to these
 * (ok-check + ProblemDetail body + parse); `authedFetch`/`ApiError`/`safeJson` stay exported
 * for the special cases (extra response logic, non-authed auth flows).
 */
export async function jsonRequest<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await authedFetch(input, init);
  if (!res.ok) throw new ApiError(res.status, await safeJson(res), res.headers);
  return (await res.json()) as T;
}

/** [jsonRequest]'s sibling for 201/204-style responses whose body is ignored. */
export async function voidRequest(input: string, init?: RequestInit): Promise<void> {
  const res = await authedFetch(input, init);
  if (!res.ok) throw new ApiError(res.status, await safeJson(res), res.headers);
}
