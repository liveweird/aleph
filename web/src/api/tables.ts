// The tables of one revision, who uses them and how they relate, and the declarations that read and write one of them.
import { buildQuery, jsonRequest } from "./http";
import type { components } from "./schema";

export type Tables = components["schemas"]["Tables"];
export type TableSummary = components["schemas"]["TableSummary"];
export type TableUseCount = components["schemas"]["TableUseCount"];
export type TableRelation = components["schemas"]["TableRelation"];
export type TableUses = components["schemas"]["TableUses"];
export type TableUse = components["schemas"]["TableUse"];

/** Without test code where `tests` is off; with it, nothing is said and everything is counted. */
const counted = (tests: boolean) => {
  const search = buildQuery(tests ? {} : { test: false });
  return search && `?${search}`;
};

export function getTables(revisionId: number, tests: boolean): Promise<Tables> {
  return jsonRequest<Tables>(`/api/v1/revisions/${revisionId}/tables${counted(tests)}`);
}

export function getTableUses(revisionId: number, tableId: number, tests: boolean): Promise<TableUses> {
  return jsonRequest<TableUses>(`/api/v1/revisions/${revisionId}/elements/${tableId}/table-uses${counted(tests)}`);
}
