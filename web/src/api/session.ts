// Session state — the stored sign-in and the render-time accessors (transport lives in ./http).

import i18n, { asSupportedLanguage } from "../i18n";
import type { components } from "./schema";

type LoginSuccess = components["schemas"]["LoginResponse"];
/** Additional roles — every user is implicitly a regular user; an empty set means no extra privileges. */
type UserRole = components["schemas"]["UserRole"];
const USER_ROLES: readonly UserRole[] = ["ADMIN"];

// ONE storage value on purpose: the token is opaque, so it and the `sessionId` it belongs to must
// be written and removed together, or another tab could pair a new token with the old identity.
export const SESSION_KEY = "aleph.auth.session";

type StoredSession = Pick<LoginSuccess, "token" | "sessionId" | "userId" | "roles">;

// Same-tab logout boundary: clearSession invalidates all pending work.
let clearSessionGeneration = 0;

function readSession(): StoredSession | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null") as Partial<StoredSession> | null;
    if (typeof parsed?.token !== "string" || typeof parsed.sessionId !== "string") return null;
    if (typeof parsed.userId !== "number" || !Array.isArray(parsed.roles)) return null;
    return { token: parsed.token, sessionId: parsed.sessionId, userId: parsed.userId, roles: parsed.roles };
  } catch {
    return null;
  }
}

export function getToken(): string | null {
  return readSession()?.token ?? null;
}

/** Tells one sign-in from the next; not a credential. */
export function getSessionId(): string | null {
  return readSession()?.sessionId ?? null;
}

export function getUserId(): number | null {
  return readSession()?.userId ?? null;
}

export function getClearSessionGeneration(): number {
  return clearSessionGeneration;
}

export function isAdmin(): boolean {
  return (readSession()?.roles ?? []).filter((role) => USER_ROLES.includes(role)).includes("ADMIN");
}

export function clearSession(): void {
  clearSessionGeneration += 1;
  localStorage.removeItem(SESSION_KEY);
}

/** Persists what /login returned and applies the user's stored language to the UI. */
export function persistSession(data: LoginSuccess): void {
  const { token, sessionId, userId, roles } = data;
  localStorage.setItem(SESSION_KEY, JSON.stringify({ token, sessionId, userId, roles } satisfies StoredSession));
  // changeLanguage caches to aleph.lang, so the stored language also becomes the device language.
  const lang = asSupportedLanguage(data.language);
  if (lang !== asSupportedLanguage(i18n.resolvedLanguage)) {
    void i18n.changeLanguage(lang);
  }
}
