import type { CoChangedFile } from "../api/coChanges";
import SourcePlace from "./SourcePlace";

/**
 * The path of one file of a pair, which opens its element where it has one. The pairs are counted over the files of the
 * indexed commit only, so every path of one has a page there.
 */
export default function CoChangedPath({ file, onOpen }: { file: CoChangedFile; onOpen: (elementId: number) => void }) {
  const { elementId, path } = file;
  return (
    <SourcePlace
      path={path}
      underline="always"
      onOpen={elementId === undefined ? undefined : () => onOpen(elementId)}
    />
  );
}
