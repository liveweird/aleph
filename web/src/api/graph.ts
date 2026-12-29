// What the graph page reads of a revision: the graph, the places behind an edge, the kinds and one element.
import { buildQuery, jsonRequest } from "./http";
import type { components, paths } from "./schema";

export type Graph = components["schemas"]["Graph"];
export type GraphApiNode = components["schemas"]["GraphNode"];
export type Level = components["schemas"]["Level"];
export type ElementRef = components["schemas"]["ElementRef"];
type DependencySitePage = components["schemas"]["DependencySitePage"];
type KindList = components["schemas"]["KindList"];
export type ElementDetail = components["schemas"]["ElementDetail"];
export type GraphQuery = paths["/api/v1/revisions/{id}/graph"]["get"]["parameters"]["query"];
export type SiteQuery = paths["/api/v1/revisions/{id}/dependency-sites"]["get"]["parameters"]["query"];

export function getGraph(revisionId: number, query: GraphQuery): Promise<Graph> {
  return jsonRequest<Graph>(`/api/v1/revisions/${revisionId}/graph?${buildQuery({ ...query })}`);
}

export function listDependencySites(revisionId: number, query: SiteQuery): Promise<DependencySitePage> {
  return jsonRequest<DependencySitePage>(`/api/v1/revisions/${revisionId}/dependency-sites?${buildQuery({ ...query })}`);
}

export function listKinds(): Promise<KindList> {
  return jsonRequest<KindList>("/api/v1/kinds");
}

export function getElement(
  revisionId: number,
  elementId: number,
  query: NonNullable<paths["/api/v1/revisions/{id}/elements/{elementId}"]["get"]["parameters"]["query"]> = {},
): Promise<ElementDetail> {
  const params = buildQuery({ ...query });
  const search = params && `?${params}`;
  return jsonRequest<ElementDetail>(`/api/v1/revisions/${revisionId}/elements/${elementId}${search}`);
}
