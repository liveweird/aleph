// Repositories API — what every user reads, and the ADMIN's candidates, registering, renaming and removing.
import { buildQuery, jsonRequest, voidRequest } from "./http";
import type { components, paths } from "./schema";

export type RepositoryResponse = components["schemas"]["RepositoryResponse"];
export type RepositoryCandidate = components["schemas"]["RepositoryCandidate"];
export type Refusal = NonNullable<RepositoryCandidate["refusal"]>;
type RepositoryCandidateList = components["schemas"]["RepositoryCandidateList"];
type RepositoryPage = components["schemas"]["RepositoryPage"];
type RepositoryCreateBody = components["schemas"]["RepositoryCreateRequest"];
type RepositoryUpdateBody = components["schemas"]["RepositoryUpdateRequest"];
export type SourceControlBody = components["schemas"]["RepositorySourceControlRequest"];
type RepositoryListQuery = NonNullable<paths["/api/v1/repositories"]["get"]["parameters"]["query"]>;

/** The problem `type`s of the 409s the contract documents for `createRepository` and `updateRepository`. */
export const REPOSITORY_NOT_A_CANDIDATE = "urn:aleph:problem:repository-not-a-candidate";
export const REPOSITORY_NAME_TAKEN = "urn:aleph:problem:repository-name-taken";
export const REPOSITORY_LOCATION_TAKEN = "urn:aleph:problem:repository-location-taken";

export function listRepositoryCandidates(): Promise<RepositoryCandidateList> {
  return jsonRequest<RepositoryCandidateList>("/api/v1/repository-candidates");
}

export function listRepositories(q: RepositoryListQuery): Promise<RepositoryPage> {
  const params = buildQuery({ page: q.page, pageSize: q.pageSize, sort: q.sort, q: q.q });
  return jsonRequest<RepositoryPage>(`/api/v1/repositories?${params}`);
}

export function getRepository(id: number): Promise<RepositoryResponse> {
  return jsonRequest<RepositoryResponse>(`/api/v1/repositories/${id}`);
}

export function createRepository(body: RepositoryCreateBody): Promise<RepositoryResponse> {
  return jsonRequest<RepositoryResponse>("/api/v1/repositories", { method: "POST", body: JSON.stringify(body) });
}

export function updateRepository(id: number, body: RepositoryUpdateBody): Promise<void> {
  return voidRequest(`/api/v1/repositories/${id}`, { method: "PUT", body: JSON.stringify(body) });
}

export function setRepositorySourceControl(id: number, body: SourceControlBody): Promise<void> {
  return voidRequest(`/api/v1/repositories/${id}/source-control`, { method: "PUT", body: JSON.stringify(body) });
}

export function deleteRepository(id: number): Promise<void> {
  return voidRequest(`/api/v1/repositories/${id}`, { method: "DELETE" });
}
