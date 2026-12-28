// From the server's positions to the markers of `@codemirror/lint`.
import type { Diagnostic } from "@codemirror/lint";
import type { QueryDiagnostic } from "../api/queries";

/** One finding as the editor marks it, already worded. */
export type QueryMarker = Pick<QueryDiagnostic, "line" | "column" | "endLine" | "endColumn"> & { message: string };

/**
 * Lines and columns are 1-based, a column counts UTF-16 code units and the end is the place after the last character.
 * Every offset is kept inside [doc], which may have changed since it was checked.
 */
export function toLintDiagnostics(markers: readonly QueryMarker[], doc: string): Diagnostic[] {
  const starts = [0];
  for (let at = doc.indexOf("\n"); at !== -1; at = doc.indexOf("\n", at + 1)) starts.push(at + 1);
  const offset = (line: number, column: number) => {
    const start = starts[line - 1];
    return start === undefined ? doc.length : Math.min(start + column - 1, doc.length);
  };
  return markers.map((marker) => {
    const from = offset(marker.line, marker.column);
    const to = offset(marker.endLine, marker.endColumn);
    return { from: Math.min(from, to), to: Math.max(from, to), severity: "error", message: marker.message };
  });
}
