// The endpoints of one revision and the tables each of them leads to.
import { buildQuery, jsonRequest } from "./http";
import type { components } from "./schema";

export type Endpoints = components["schemas"]["Endpoints"];
export type EndpointSummary = components["schemas"]["EndpointSummary"];
export type EndpointTable = components["schemas"]["EndpointTable"];
export type EndpointLead = components["schemas"]["EndpointLead"];

/** Without test code where `tests` is off; with it, nothing is said and everything is counted. */
export function getEndpoints(revisionId: number, tests: boolean): Promise<Endpoints> {
  const search = buildQuery(tests ? {} : { test: false });
  const query = search === "" ? "" : `?${search}`;
  return jsonRequest<Endpoints>(`/api/v1/revisions/${revisionId}/endpoints${query}`);
}
