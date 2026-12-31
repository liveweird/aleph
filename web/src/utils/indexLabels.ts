// The words for the fixed values of an index: job states and errors, file states, and an element's properties. Every key
// is written out, so that the locale tests can find it.
import type { ParseKeys } from "i18next";
import type { ElementDetail, ElementOrigin, UnresolvedReason } from "../api/elements";
import type { IndexJobErrorCode, IndexJobStatus } from "../api/indexJobs";
import type { Refusal } from "../api/repositories";
import type { FileStatus, Revision, SkipReason } from "../api/revisions";

export const JOB_STATUS_LABELS: Record<IndexJobStatus, ParseKeys> = {
  PENDING: "indexing.status.PENDING",
  RUNNING: "indexing.status.RUNNING",
  SUCCEEDED: "indexing.status.SUCCEEDED",
  FAILED: "indexing.status.FAILED",
  CANCELLED: "indexing.status.CANCELLED",
};

/** What each failure means and what to do about it. */
export const JOB_ERROR_LABELS: Record<IndexJobErrorCode, ParseKeys> = {
  REPOSITORY_NOT_FOUND: "indexing.error.REPOSITORY_NOT_FOUND",
  REPOSITORY_UNSAFE: "indexing.error.REPOSITORY_UNSAFE",
  REPOSITORY_UNREADABLE: "indexing.error.REPOSITORY_UNREADABLE",
  REPOSITORY_EMPTY: "indexing.error.REPOSITORY_EMPTY",
  REPOSITORY_CORRUPT: "indexing.error.REPOSITORY_CORRUPT",
  REPOSITORY_UNSUPPORTED: "indexing.error.REPOSITORY_UNSUPPORTED",
  REPOSITORY_CHANGED: "indexing.error.REPOSITORY_CHANGED",
  TOO_MANY_FILES: "indexing.error.TOO_MANY_FILES",
  TOO_MANY_ENTRIES: "indexing.error.TOO_MANY_ENTRIES",
  GIT_DIRECTORY_TOO_LARGE: "indexing.error.GIT_DIRECTORY_TOO_LARGE",
  JOB_TIME_LIMIT: "indexing.error.JOB_TIME_LIMIT",
  TOO_MANY_FAILED_FILES: "indexing.error.TOO_MANY_FAILED_FILES",
  RETRIES_EXHAUSTED: "indexing.error.RETRIES_EXHAUSTED",
  PARSER_UNAVAILABLE: "indexing.error.PARSER_UNAVAILABLE",
  ANALYSIS_FAILED: "indexing.error.ANALYSIS_FAILED",
  BUILD_TOO_LARGE: "indexing.error.BUILD_TOO_LARGE",
  PARSER_FORBIDDEN_CALL: "indexing.error.PARSER_FORBIDDEN_CALL",
  PARSER_TIME_LIMIT: "indexing.error.PARSER_TIME_LIMIT",
};

/** The plugin that reads settings files, which leaves out what it does not understand, at times with all that follows. */
export const SETTINGS_PLUGIN = "appsettings";

/** A request that a framework hands to a function: each framework that serves some has a kind of this name. */
export const isEndpointKind = (kind: string): boolean => kind.endsWith(".endpoint");

export const isSettingsKind = (kind: string): boolean => kind.startsWith(`${SETTINGS_PLUGIN}.`);

/** A table of a database, as code maps a class to it: each library that does so has a kind of this name. */
export const isTableKind = (kind: string): boolean => kind.endsWith(".table");

/** The word for a file's state. A settings file with lines that are no setting has no errors of syntax. */
export const fileStatusLabel = (status: FileStatus, settings: boolean): ParseKeys =>
  settings && status === "SYNTAX_ERRORS" ? "indexing.fileStatus.PARTLY_READ" : FILE_STATUS_LABELS[status];

export const FILE_STATUS_LABELS: Record<FileStatus, ParseKeys> = {
  INDEXED: "indexing.fileStatus.INDEXED",
  SYNTAX_ERRORS: "indexing.fileStatus.SYNTAX_ERRORS",
  SKIPPED: "indexing.fileStatus.SKIPPED",
};

export const SKIP_REASON_LABELS: Record<SkipReason, ParseKeys> = {
  TOO_LARGE: "indexing.skip.TOO_LARGE",
  SYMLINK: "indexing.skip.SYMLINK",
  SUBMODULE: "indexing.skip.SUBMODULE",
  WORKER_STOPPED: "indexing.skip.WORKER_STOPPED",
  TIMEOUT: "indexing.skip.TIMEOUT",
  TOO_DEEP: "indexing.skip.TOO_DEEP",
  TOO_MANY_NODES: "indexing.skip.TOO_MANY_NODES",
  PARSER_FAILED: "indexing.skip.PARSER_FAILED",
};

export const UNLISTED_LABELS: Record<Revision["unlisted"][number]["reason"], ParseKeys> = {
  NAME_NOT_UTF8: "indexing.unlisted.NAME_NOT_UTF8",
  PATH_TOO_LONG: "indexing.unlisted.PATH_TOO_LONG",
  DUPLICATE_NAME: "indexing.unlisted.DUPLICATE_NAME",
};

export const UNRESOLVED_LABELS: Record<UnresolvedReason, ParseKeys> = {
  NOT_FOUND: "indexing.unresolved.NOT_FOUND",
  RECEIVER_UNKNOWN: "indexing.unresolved.RECEIVER_UNKNOWN",
  TOO_MANY: "indexing.unresolved.TOO_MANY",
};

export const ORIGIN_LABELS: Record<ElementOrigin, ParseKeys> = {
  WRITTEN: "elements.origin.WRITTEN",
  GENERATED: "elements.origin.GENERATED",
  SYNTHESIZED: "elements.origin.SYNTHESIZED",
};

export const VISIBILITY_LABELS: Record<NonNullable<ElementDetail["visibility"]>, ParseKeys> = {
  PUBLIC: "elements.visibility.PUBLIC",
  MODULE: "elements.visibility.MODULE",
  NAMESPACE: "elements.visibility.NAMESPACE",
  SUBTYPES: "elements.visibility.SUBTYPES",
  PRIVATE: "elements.visibility.PRIVATE",
};

export const ABSTRACTNESS_LABELS: Record<NonNullable<ElementDetail["abstractness"]>, ParseKeys> = {
  ABSTRACT: "elements.abstractness.ABSTRACT",
  OPEN: "elements.abstractness.OPEN",
  FINAL: "elements.abstractness.FINAL",
};

/** Why a folder is not read: said when it is offered, and, for those without words of their own below, by a job. */
export const REFUSAL_LABELS: Record<Refusal, ParseKeys> = {
  SYMLINK: "repositories.refusal.SYMLINK",
  GIT_FILE: "repositories.refusal.GIT_FILE",
  COMMONDIR: "repositories.refusal.COMMONDIR",
  ALTERNATES: "repositories.refusal.ALTERNATES",
  UNREADABLE: "repositories.refusal.UNREADABLE",
  UNSAFE_NAME: "repositories.refusal.UNSAFE_NAME",
};

/** The words of a failed job's detail where they differ from a refused folder's, or no folder is refused with it. */
export const JOB_DETAIL_LABELS = {
  SYMLINK: "indexing.detail.SYMLINK",
  UNREADABLE: "indexing.detail.UNREADABLE",
  LOCATION: "indexing.detail.LOCATION",
  OUTSIDE_ROOT: "indexing.detail.OUTSIDE_ROOT",
  REF: "indexing.detail.REF",
  PROJECT_FILES: "indexing.detail.PROJECT_FILES",
  PROJECT_TEXT: "indexing.detail.PROJECT_TEXT",
  MODULES: "indexing.detail.MODULES",
  ELEMENTS: "indexing.detail.ELEMENTS",
  ROWS: "indexing.detail.ROWS",
} satisfies Record<string, ParseKeys>;

type History = NonNullable<Revision["history"]>;
type Readings = NonNullable<History["readings"]>;

/** Why there is no history, and what to do about it. */
export const HISTORY_GAP_LABELS: Record<Exclude<History["state"], "COMPLETE">, ParseKeys> = {
  SHALLOW: "indexing.historyGap.SHALLOW",
  TOO_LARGE: "indexing.historyGap.TOO_LARGE",
  UNREADABLE: "indexing.historyGap.UNREADABLE",
  INCOMPLETE: "indexing.historyGap.INCOMPLETE",
};

export const COMMIT_KIND_LABELS: Record<Readings["kinds"][number]["kind"], ParseKeys> = {
  FEATURE: "indexing.commitKind.FEATURE",
  FIX: "indexing.commitKind.FIX",
  REVERT: "indexing.commitKind.REVERT",
  REFACTORING: "indexing.commitKind.REFACTORING",
  UPKEEP: "indexing.commitKind.UPKEEP",
  UNKNOWN: "indexing.commitKind.UNKNOWN",
  MERGE: "indexing.commitKind.MERGE",
};

export const CHANGE_NATURE_LABELS: Record<Readings["changes"][number]["nature"], ParseKeys> = {
  REAL: "indexing.changeNature.REAL",
  NAMES: "indexing.changeNature.NAMES",
  IMPORTS: "indexing.changeNature.IMPORTS",
  COMMENTS: "indexing.changeNature.COMMENTS",
  LAYOUT: "indexing.changeNature.LAYOUT",
  SAME: "indexing.changeNature.SAME",
  LOCK_FILE: "indexing.changeNature.LOCK_FILE",
};
