// The sign-in most page tests start from: an administrator, who is user 1.
import { persistSession } from "../api/session";
import { loginResponse } from "./fixtures";

export function signInAsAdmin(): void {
  persistSession(loginResponse({ userId: 1, roles: ["ADMIN"] }));
}

export function signInAsUser(): void {
  persistSession(loginResponse({ userId: 1, roles: [] }));
}
