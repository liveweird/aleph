// Shared typed builders for API response literals in tests. Types come from the generated
// schema; pass `overrides` to change only what a test cares about.

import type { components } from "../api/schema";

export function loginResponse(
  overrides: Partial<components["schemas"]["LoginResponse"]> = {},
): components["schemas"]["LoginResponse"] {
  return {
    token: "token-1",
    expiresAt: 1_900_000_000_000,
    sessionId: "session-1",
    userId: 7,
    roles: [],
    language: "en",
    ...overrides,
  };
}

export function repositoryResponse(
  overrides: Partial<components["schemas"]["RepositoryResponse"]> = {},
): components["schemas"]["RepositoryResponse"] {
  return { id: 3, name: "Shop", location: "kotlin/shop", createdAt: 1_790_000_000_000, ...overrides };
}

export function userResponse(
  overrides: Partial<components["schemas"]["UserResponse"]> = {},
): components["schemas"]["UserResponse"] {
  return { id: 7, name: "Alice Admin", email: "alice@aleph.local", roles: ["ADMIN"], language: "en", ...overrides };
}
