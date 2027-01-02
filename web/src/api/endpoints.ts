// The endpoints of one revision and the tables each of them leads to.
import { buildQuery, jsonRequest } from "./http";
import type { components } from "./schema";

export type Endpoints = components["schemas"]["Endpoints"];
export type EndpointSummary = components["schemas"]["EndpointSummary"];
export type EndpointTable = components["schemas"]["EndpointTable"];
export type EndpointLead = components["schemas"]["EndpointLead"];
export type EndpointWays = components["schemas"]["EndpointWays"];
export type WayStep = components["schemas"]["WayStep"];
export type WayEnd = components["schemas"]["WayEnd"];

/** Without test code where `tests` is off; with it, nothing is said and everything is counted. */
export function getEndpoints(revisionId: number, tests: boolean): Promise<Endpoints> {
  const search = buildQuery(tests ? {} : { test: false });
  const query = search === "" ? "" : `?${search}`;
  return jsonRequest<Endpoints>(`/api/v1/revisions/${revisionId}/endpoints${query}`);
}

/** The way from one endpoint to each table it leads to, the same whatever is counted. */
export function getEndpointWays(revisionId: number, endpointId: number): Promise<EndpointWays> {
  return jsonRequest<EndpointWays>(`/api/v1/revisions/${revisionId}/elements/${endpointId}/ways`);
}
