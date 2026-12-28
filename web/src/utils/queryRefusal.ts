import { ApiError } from "../api/http";

/** The refusals of a query, told apart by the problem's `type`: none of them is an error of the server. */
const REFUSALS = {
  "urn:aleph:problem:query-invalid": "invalid",
  "urn:aleph:problem:query-too-broad": "broad",
  "urn:aleph:problem:query-too-slow": "slow",
  "urn:aleph:problem:query-budget-spent": "spent",
} as const;

export type QueryRefusal = (typeof REFUSALS)[keyof typeof REFUSALS];

export function queryRefusal(error: unknown): QueryRefusal | undefined {
  if (!(error instanceof ApiError) || !error.type) return undefined;
  return (REFUSALS as Record<string, QueryRefusal>)[error.type];
}
