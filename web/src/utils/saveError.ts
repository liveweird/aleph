import type { ParseKeys, TFunction } from "i18next";
import { ApiError, isTimeoutError } from "../api/http";

export interface SaveErrorKeys {
  /** 401 — omit to route it through the generic fallbacks (the login page's wrong-credentials). */
  unauthorized?: ParseKeys;
  /** 429 — omit to route it through the generic fallbacks (the login page's account lockout). */
  tooManyRequests?: ParseKeys;
  /** Any otherwise-unmatched ApiError status; interpolates {{status}}. */
  failedStatus?: ParseKeys;
  /** Generic + network fallback. */
  failed: ParseKeys;
}

/** Maps a mutation failure to the page's fixed vocabulary — never render error.message. */
export function saveErrorMessage(err: unknown, t: TFunction, keys: SaveErrorKeys): string {
  if (err instanceof ApiError) {
    if (err.status === 401 && keys.unauthorized) return t(keys.unauthorized);
    if (err.status === 429 && keys.tooManyRequests) return t(keys.tooManyRequests);
    if (keys.failedStatus) return t(keys.failedStatus, { status: err.status });
  }
  if (isTimeoutError(err)) return t("common.error.timeout");
  return t(keys.failed);
}
