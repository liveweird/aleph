import { Anchor, Box } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useSourceScope } from "../hooks/useSourceScope";
import { revealHidden } from "../utils/hiddenText";
import { fileUrl } from "../utils/sourceLinks";
import classes from "../theme.module.css";
import { CodePath } from "./CodeText";
import ExternalSourceLink from "./ExternalSourceLink";

/** The lines as editors take them after a path: `:12`, `:12-30`, or nothing. */
function linesOf(lineStart?: number, lineEnd?: number): string {
  if (lineStart === undefined) return "";
  if (lineEnd === undefined || lineEnd === lineStart) return `:${lineStart}`;
  return `:${lineStart}-${lineEnd}`;
}

interface Place {
  /** From the top of the repository. */
  path: string;
  lineStart?: number;
  lineEnd?: number;
}

function usePlaceLink({ path, lineStart, lineEnd }: Place): { href: string; label: string } | undefined {
  const { t } = useTranslation();
  const { source, commit } = useSourceScope();
  if (!source || commit === undefined) return undefined;
  const href = fileUrl(source, commit, path, lineStart, lineEnd);
  if (href === undefined) return undefined;
  const place = `${revealHidden(path)}${linesOf(lineStart, lineEnd)}`;
  return { href, label: t("common.source.openPlace", { place, repository: source.repository }) };
}

/** The icon alone, for a place that is told in other words. Nothing where there is no page to open. */
export function PlaceLink(place: Place) {
  const link = usePlaceLink(place);
  return link ? <ExternalSourceLink {...link} /> : null;
}

/**
 * Where something is written: the file's path from the top of the repository, and the lines, with the way to them in
 * the source control where there is one. Every path and line on screen is written here.
 */
export default function SourcePlace({
  path,
  lineStart,
  lineEnd,
  shown = path,
  onOpen,
  underline,
  linked = true,
}: Place & {
  /** What is written where the whole path already stands nearby: the file's own name. The link leads to [path]. */
  shown?: string;
  /** Makes the words a button, which the icon stands beside: one is never inside the other. */
  onOpen?: () => void;
  underline?: "always";
  /** False where there is nothing to open at the other end, as of a submodule. */
  linked?: boolean;
}) {
  const link = usePlaceLink({ path, lineStart, lineEnd });
  const words = (
    <Box component="span" className={classes.folder}>
      <span dir="ltr" className={classes.folderPath}>
        <CodePath path={shown} />
        {linesOf(lineStart, lineEnd)}
      </span>
    </Box>
  );
  const told = onOpen ? (
    <Anchor component="button" type="button" size="sm" ta="left" underline={underline} onClick={onOpen}>
      {words}
    </Anchor>
  ) : (
    words
  );
  if (!linked || !link) return told;
  return (
    <Box component="span" style={{ display: "flex", alignItems: "center", gap: 4 }}>
      {told}
      <ExternalSourceLink {...link} />
    </Box>
  );
}
