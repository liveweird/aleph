/** The first ten characters of a commit's id, or as many as a list has room for: enough to find it with git. */
export function shortCommit(id: string, length = 10): string {
  return id.slice(0, length);
}
