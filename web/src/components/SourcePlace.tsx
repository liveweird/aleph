import { Box } from "@mantine/core";
import classes from "../theme.module.css";
import { CodePath } from "./CodeText";

/** The lines as editors take them after a path: `:12`, `:12-30`, or nothing. */
function linesOf(lineStart?: number, lineEnd?: number): string {
  if (lineStart === undefined) return "";
  if (lineEnd === undefined || lineEnd === lineStart) return `:${lineStart}`;
  return `:${lineStart}-${lineEnd}`;
}

/** Where something is written: the file's path from the top of the repository, and the lines. */
export default function SourcePlace({
  path,
  lineStart,
  lineEnd,
}: {
  path: string;
  lineStart?: number;
  lineEnd?: number;
}) {
  return (
    <Box component="span" className={classes.folder}>
      <span dir="ltr" className={classes.folderPath}>
        <CodePath path={path} />
        {linesOf(lineStart, lineEnd)}
      </span>
    </Box>
  );
}
