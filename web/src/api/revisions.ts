// One revision of a repository's index: its summary and its files.
import { buildQuery, jsonRequest } from "./http";
import type { components, paths } from "./schema";

export type Revision = components["schemas"]["Revision"];
export type ResolutionTally = components["schemas"]["ResolutionTally"];
export type ScoreSpread = components["schemas"]["ScoreSpread"];
export type RevisionFile = components["schemas"]["RevisionFile"];
export type FileStatus = components["schemas"]["FileStatus"];
export type SkipReason = components["schemas"]["SkipReason"];
type RevisionFilePage = components["schemas"]["RevisionFilePage"];
type FileListQuery = NonNullable<paths["/api/v1/revisions/{id}/files"]["get"]["parameters"]["query"]>;

export function getRevision(id: number): Promise<Revision> {
  return jsonRequest<Revision>(`/api/v1/revisions/${id}`);
}

export function listRevisionFiles(revisionId: number, q: FileListQuery): Promise<RevisionFilePage> {
  const params = buildQuery({ page: q.page, pageSize: q.pageSize, sort: q.sort, q: q.q, status: q.status });
  return jsonRequest<RevisionFilePage>(`/api/v1/revisions/${revisionId}/files?${params}`);
}
