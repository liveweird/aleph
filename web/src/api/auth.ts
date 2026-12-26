// Auth flows — login and logout (transport in ./http, session state in ./session).

import { API_BASE, ApiError, ownsCurrentSession, safeJson, sessionBoundary, timeoutSignal } from "./http";
import type { paths } from "./schema";
import { clearSession, getToken, persistSession } from "./session";

type LoginBody = paths["/api/v1/login"]["post"]["requestBody"]["content"]["application/json"];
type LoginOk = paths["/api/v1/login"]["post"]["responses"]["200"]["content"]["application/json"];

export async function login(credentials: LoginBody): Promise<void> {
  const res = await fetch(`${API_BASE}/api/v1/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(credentials),
    signal: timeoutSignal(),
  });
  if (!res.ok) throw new ApiError(res.status, await safeJson(res));
  persistSession((await res.json()) as LoginOk);
}

/**
 * Signs out: revokes server-side (best-effort) and clears the local session. Resolves false when
 * another sign-in or sign-out replaced this session while the revoke was in flight — the caller
 * then leaves the newer state alone.
 */
export async function logout(): Promise<boolean> {
  const token = getToken();
  if (!token) return true;
  // Captured BEFORE the await: if the session is signed out and ANOTHER login happens while
  // the revoke is in flight, this call's late completion must not wipe the new session.
  const owner = sessionBoundary();
  try {
    await fetch(`${API_BASE}/api/v1/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      signal: timeoutSignal(),
    });
  } catch {
    // Best-effort revoke: offline/timeout must not block the LOCAL sign-out — a rejected
    // fetch skipping clearSession would leave the user apparently signed in.
  }
  if (!ownsCurrentSession(owner)) return false;
  clearSession();
  return true;
}
