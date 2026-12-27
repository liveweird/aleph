/** The first ten characters of a commit's id, enough to find it with git. */
export function shortCommit(id: string): string {
  return id.slice(0, 10);
}
