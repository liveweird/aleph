// The pairs of files of one revision that keep changing together, and the commits behind each.
import { buildQuery, jsonRequest } from "./http";
import type { components, paths } from "./schema";

export type CoChange = components["schemas"]["CoChange"];
export type CoChangedFile = components["schemas"]["CoChangedFile"];
export type FileDependency = components["schemas"]["FileDependency"];
export type SetAside = components["schemas"]["SetAside"];
type CoChangePage = components["schemas"]["CoChangePage"];
type ElementCommitPage = components["schemas"]["ElementCommitPage"];

type Query<P extends keyof paths> = paths[P] extends { get: { parameters: { query?: infer Q } } } ? NonNullable<Q> : never;

export function listCoChanges(revisionId: number, q: Query<"/api/v1/revisions/{id}/co-changes">): Promise<CoChangePage> {
  const params = buildQuery({ ...q });
  return jsonRequest<CoChangePage>(`/api/v1/revisions/${revisionId}/co-changes?${params}`);
}

export function listCoChangeCommits(
  revisionId: number,
  coChangeId: number,
  q: Query<"/api/v1/revisions/{id}/co-changes/{coChangeId}/commits">,
): Promise<ElementCommitPage> {
  const params = buildQuery({ ...q });
  return jsonRequest<ElementCommitPage>(`/api/v1/revisions/${revisionId}/co-changes/${coChangeId}/commits?${params}`);
}
