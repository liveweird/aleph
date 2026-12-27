// Index jobs — what every user reads, and the ADMIN's "index now" and cancel.
import { buildQuery, jsonRequest } from "./http";
import type { components, paths } from "./schema";

export type IndexJob = components["schemas"]["IndexJob"];
export type IndexJobStatus = components["schemas"]["IndexJobStatus"];
export type IndexJobErrorCode = NonNullable<IndexJob["errorCode"]>;
type IndexJobPage = components["schemas"]["IndexJobPage"];
type IndexJobRequested = components["schemas"]["IndexJobRequested"];
type IndexJobListQuery = NonNullable<paths["/api/v1/repositories/{id}/index-jobs"]["get"]["parameters"]["query"]>;

/** The problem `type` of `cancelIndexJob`'s 409. */
export const INDEX_JOB_FINISHED = "urn:aleph:problem:index-job-finished";

/** How often what an open job changes is read again. */
const POLL_MS = 5_000;

/** Waiting or running: the job can still change, and can be cancelled. */
export function isOpenJob(job: IndexJob | undefined): boolean {
  return job?.status === "PENDING" || job?.status === "RUNNING";
}

/** Which of the two passes over the files a job is in: declarations, then references. `filesDone` starts again. */
export function readingPass(job: IndexJob): 1 | 2 | undefined {
  if (job.status !== "RUNNING") return undefined;
  if (job.phase === "READING") return 1;
  return job.phase === "RESOLVING" ? 2 : undefined;
}

/** A query's `refetchInterval`: every five seconds while something is open, else not at all. */
export function pollWhile(open: boolean): number | false {
  return open ? POLL_MS : false;
}

export function listIndexJobs(repositoryId: number, q: IndexJobListQuery): Promise<IndexJobPage> {
  const params = buildQuery({ page: q.page, pageSize: q.pageSize, sort: q.sort, status: q.status });
  return jsonRequest<IndexJobPage>(`/api/v1/repositories/${repositoryId}/index-jobs?${params}`);
}

export function requestIndexJob(repositoryId: number): Promise<IndexJobRequested> {
  return jsonRequest<IndexJobRequested>(`/api/v1/repositories/${repositoryId}/index-jobs`, { method: "POST" });
}

export function cancelIndexJob(jobId: number): Promise<IndexJob> {
  return jsonRequest<IndexJob>(`/api/v1/index-jobs/${jobId}/cancel`, { method: "POST" });
}
