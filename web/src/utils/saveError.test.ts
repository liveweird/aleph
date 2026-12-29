import { describe, expect, test } from "vitest";
import { ApiError } from "../api/http";
import i18n from "../i18n";
import { loadErrorMessage, saveErrorMessage, type SaveErrorKeys } from "./saveError";

const t = i18n.t;
const KEYS: SaveErrorKeys = {
  unauthorized: "auth.invalidCredentials",
  tooManyRequests: "auth.accountLocked",
  forbidden: "users.cannotDeleteSelf",
  notFound: "users.userGone",
  conflict: "users.lastAdminError",
  failedStatus: "common.error.actionFailedStatus",
  failed: "common.error.actionFailed",
};
const offline = new TypeError("Failed to fetch");
const timeout = new DOMException("slow", "TimeoutError");

describe("saveErrorMessage", () => {
  test.each([
    [401, "Invalid email or password"],
    [403, "You cannot delete your own account."],
    [404, "User no longer exists."],
    [409, "The last active administrator cannot be demoted."],
    [429, "Too many sign-in attempts. Try again shortly."],
    [500, "Action failed (500)"],
  ])("a %i gets its own wording, never the server's", (status, expected) => {
    expect(saveErrorMessage(new ApiError(status, { detail: "server text" }), t, KEYS)).toBe(expected);
  });

  test("a status without a key falls back to the generic message", () => {
    expect(saveErrorMessage(new ApiError(409, null), t, { failed: "common.error.actionFailed" })).toBe(
      "Action failed. Check your connection and try again.",
    );
  });

  test("a history too large for a period is told from another refusal by its type", () => {
    const tooSlow = new ApiError(400, { type: "urn:aleph:problem:period-too-slow", detail: "server text" });
    expect(loadErrorMessage(tooSlow, t)).toBe(
      "This history is too large to count a period when asked. Choose the whole history.",
    );
    expect(loadErrorMessage(new ApiError(400, {}), t)).toContain("400");
  });

  test("a request that never answered is told apart from a timeout", () => {
    expect(saveErrorMessage(offline, t, KEYS)).toBe("Action failed. Check your connection and try again.");
    expect(saveErrorMessage(timeout, t, KEYS)).toBe("The request timed out. Try again.");
  });
});

describe("loadErrorMessage", () => {
  test.each([
    [new ApiError(503, null), "Load failed (503)"],
    [timeout, "The request timed out. Try again."],
    [offline, "Network error. Check your connection and try again."],
  ])("describes %s", (error, expected) => {
    expect(loadErrorMessage(error, t)).toBe(expected);
  });
});
