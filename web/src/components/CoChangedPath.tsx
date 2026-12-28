import type { CoChangedFile } from "../api/coChanges";
import SourcePlace from "./SourcePlace";

/**
 * The path of one file of a pair, which leads to its element where it has one. The pairs are counted over the files of
 * the indexed commit only, so every path of one has a page in the source control.
 */
export default function CoChangedPath({ file, onOpen }: { file: CoChangedFile; onOpen?: (elementId: number) => void }) {
  return <SourcePlace path={file.path} elementId={file.elementId} onOpen={onOpen} />;
}
