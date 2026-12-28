// The query language over HTTP. Both are a POST because a query does not fit the request line.
import { buildQuery, jsonRequest } from "./http";
import type { components, paths } from "./schema";

export type QueryCheck = components["schemas"]["QueryCheck"];
export type QueryDiagnostic = components["schemas"]["QueryDiagnostic"];
export type QueryMeasure = components["schemas"]["QueryMeasure"];
export type QueryLeftOut = components["schemas"]["QueryLeftOut"];
type QueryElementPage = components["schemas"]["QueryElementPage"];
export type QueryGraph = components["schemas"]["QueryGraph"];
type QueryText = components["schemas"]["QueryText"];
export type QueryElementsParameters = NonNullable<
  paths["/api/v1/revisions/{id}/query/elements"]["post"]["parameters"]["query"]
>;
export type QueryGraphParameters = NonNullable<
  paths["/api/v1/revisions/{id}/query/graph"]["post"]["parameters"]["query"]
>;

const body = (query: string) => JSON.stringify({ query } satisfies QueryText);

export function checkQuery(query: string, signal?: AbortSignal): Promise<QueryCheck> {
  return jsonRequest<QueryCheck>("/api/v1/query/check", { method: "POST", body: body(query), signal });
}

/** What the cache holds for one query over one revision: every page of its list and its picture. */
export const queryAnswerKey = (revisionId: number, query: string) => ["query-answer", revisionId, query] as const;

// No signal of the caller's: a request that is cut off is charged all the query time a request has.
export function queryElements(revisionId: number, query: string, q: QueryElementsParameters): Promise<QueryElementPage> {
  const params = buildQuery({ ...q });
  return jsonRequest<QueryElementPage>(`/api/v1/revisions/${revisionId}/query/elements?${params}`, {
    method: "POST",
    body: body(query),
  });
}

export function queryGraph(revisionId: number, query: string, q: QueryGraphParameters): Promise<QueryGraph> {
  const params = buildQuery({ ...q });
  return jsonRequest<QueryGraph>(`/api/v1/revisions/${revisionId}/query/graph?${params}`, {
    method: "POST",
    body: body(query),
  });
}
