import { Anchor } from "@mantine/core";
import type { CoChangedFile } from "../api/coChanges";
import SourcePlace from "./SourcePlace";

/** The path of one file of a pair, which opens its element where it has one. */
export default function CoChangedPath({ file, onOpen }: { file: CoChangedFile; onOpen: (elementId: number) => void }) {
  const { elementId, path } = file;
  if (elementId === undefined) return <SourcePlace path={path} />;
  return (
    <Anchor component="button" type="button" size="sm" ta="left" underline="always" onClick={() => onOpen(elementId)}>
      <SourcePlace path={path} />
    </Anchor>
  );
}
