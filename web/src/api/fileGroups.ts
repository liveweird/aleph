// The files of one revision in groups that use each other, each with the package that holds it.
import { buildQuery, jsonRequest } from "./http";
import type { components, paths } from "./schema";

export type FileGroups = components["schemas"]["FileGroups"];
export type FileGroup = components["schemas"]["FileGroup"];
export type GroupedFile = components["schemas"]["GroupedFile"];
export type GroupGrain = components["schemas"]["GroupGrain"];
type FileGroupsQuery = NonNullable<paths["/api/v1/revisions/{id}/file-groups"]["get"]["parameters"]["query"]>;

export function getFileGroups(revisionId: number, query: FileGroupsQuery): Promise<FileGroups> {
  return jsonRequest<FileGroups>(`/api/v1/revisions/${revisionId}/file-groups?${buildQuery({ ...query })}`);
}
