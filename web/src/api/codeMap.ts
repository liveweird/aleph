// The files of one revision by size, with what holds them and what was measured on each, and what the changes of one
// of them reached.
import { buildQuery, jsonRequest } from "./http";
import type { components, paths } from "./schema";

export type CodeMap = components["schemas"]["CodeMap"];
export type MapFile = components["schemas"]["MapFile"];
export type MapContainer = components["schemas"]["MapContainer"];
export type ElementReach = components["schemas"]["ElementReach"];
export type ReachMember = components["schemas"]["ReachMember"];
export type ReachedFile = components["schemas"]["ReachedFile"];
type CodeMapQuery = NonNullable<paths["/api/v1/revisions/{id}/code-map"]["get"]["parameters"]["query"]>;

export function getCodeMap(revisionId: number, query: CodeMapQuery): Promise<CodeMap> {
  return jsonRequest<CodeMap>(`/api/v1/revisions/${revisionId}/code-map?${buildQuery({ ...query })}`);
}

export function getElementReach(revisionId: number, elementId: number): Promise<ElementReach> {
  return jsonRequest<ElementReach>(`/api/v1/revisions/${revisionId}/elements/${elementId}/reach`);
}
