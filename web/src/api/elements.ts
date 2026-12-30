// The elements of one revision and what each depends on. One element and the kinds are read by `graph.ts`.
import { buildQuery, jsonRequest } from "./http";
import type { components, paths } from "./schema";

export type ElementSummary = components["schemas"]["ElementSummary"];
export type ElementDetail = components["schemas"]["ElementDetail"];
export type ElementDetailComplexity = components["schemas"]["ElementDetailComplexity"];
export type ElementDetailFan = components["schemas"]["ElementDetailFan"];
export type ElementChanges = components["schemas"]["ElementChanges"];
export type ElementCommit = components["schemas"]["ElementCommit"];
export type FlowConstruct = components["schemas"]["FlowConstruct"];
export type ElementOrigin = components["schemas"]["ElementOrigin"];
export type DependencyTotals = components["schemas"]["DependencyTotals"];
export type ElementDependency = components["schemas"]["ElementDependency"];
export type UnresolvedReference = components["schemas"]["UnresolvedReference"];
export type UnresolvedReason = components["schemas"]["UnresolvedReason"];
type ElementPage = components["schemas"]["ElementPage"];
export type ElementDependencyPage = components["schemas"]["ElementDependencyPage"];
type ElementCommitPage = components["schemas"]["ElementCommitPage"];
type UnresolvedReferencePage = components["schemas"]["UnresolvedReferencePage"];

type Query<P extends keyof paths> = paths[P] extends { get: { parameters: { query?: infer Q } } } ? NonNullable<Q> : never;
export type ElementListQuery = Query<"/api/v1/revisions/{id}/elements">;
type DependencyListQuery = Query<"/api/v1/revisions/{id}/elements/{elementId}/dependencies">;
type UnresolvedListQuery = Query<"/api/v1/revisions/{id}/unresolved-references">;

export function listElements(revisionId: number, q: ElementListQuery): Promise<ElementPage> {
  const params = buildQuery({ ...q });
  return jsonRequest<ElementPage>(`/api/v1/revisions/${revisionId}/elements?${params}`);
}

/** What the revision has under an element's keys; a `POST` only because a key may be longer than a URL should be. */
export function locateElement(
  revisionId: number,
  body: components["schemas"]["ElementLocateRequest"],
): Promise<components["schemas"]["ElementLocation"]> {
  return jsonRequest(`/api/v1/revisions/${revisionId}/elements/locate`, { method: "POST", body: JSON.stringify(body) });
}

export function listElementDependencies(
  revisionId: number,
  elementId: number,
  q: DependencyListQuery,
): Promise<ElementDependencyPage> {
  const params = buildQuery({ ...q });
  return jsonRequest<ElementDependencyPage>(
    `/api/v1/revisions/${revisionId}/elements/${elementId}/dependencies?${params}`,
  );
}

export function listElementCommits(
  revisionId: number,
  elementId: number,
  q: Query<"/api/v1/revisions/{id}/elements/{elementId}/commits">,
): Promise<ElementCommitPage> {
  const params = buildQuery({ ...q });
  return jsonRequest<ElementCommitPage>(`/api/v1/revisions/${revisionId}/elements/${elementId}/commits?${params}`);
}

export function listUnresolvedReferences(revisionId: number, q: UnresolvedListQuery): Promise<UnresolvedReferencePage> {
  const params = buildQuery({ ...q });
  return jsonRequest<UnresolvedReferencePage>(`/api/v1/revisions/${revisionId}/unresolved-references?${params}`);
}
