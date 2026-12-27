import { Fragment } from "react";
import { Box, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import classes from "../theme.module.css";

// What draws nothing or passes for a space, so that two names could look alike; and a space that begins
// or ends a name, which cannot be seen either. The capturing group makes `split` keep the matches.
const INVISIBLE = /(^ | $|[\p{Default_Ignorable_Code_Point}\p{Cc}\p{Cf}\p{Zl}\p{Zp}\u2800]|(?! )\p{Zs})/gu;

/** As the API writes them: `\uXXXX`, and a character above U+FFFF as the two halves of its surrogate pair. */
function escapeOf(character: string): string {
  return character
    .split("")
    .map((unit) => `\\u${unit.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}`)
    .join("");
}

/** One name of a path, with what cannot be seen written out. */
function visible(name: string) {
  // The matches are at the odd indexes.
  return name.split(INVISIBLE).map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className={classes.folderEscape}>
        {escapeOf(part)}
      </span>
    ) : (
      part
    ),
  );
}

/**
 * A folder's path relative to the folder of repositories. Its names are chosen by whoever can write
 * there, so it is hostile text: shown whole, wrapped anywhere, left to right, each name isolated so that
 * right-to-left letters cannot reorder the path, and with invisible characters written out.
 */
export default function FolderPath({ location }: { location: string }) {
  const { t } = useTranslation();
  return (
    <Box component="span" className={classes.folder}>
      <span dir="ltr" className={classes.folderPath}>
        {location.split("/").map((name, index) => (
          <Fragment key={index}>
            {index > 0 && "/"}
            <bdi>{visible(name)}</bdi>
          </Fragment>
        ))}
      </span>
      {location === "." && (
        <Text component="span" size="xs" c="dimmed">
          {" "}
          {t("repositories.rootFolder")}
        </Text>
      )}
    </Box>
  );
}
