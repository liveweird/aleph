import { Fragment } from "react";
import { Box, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import classes from "../theme.module.css";
import { Written } from "./CodeText";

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
            <bdi>
              <Written text={name} />
            </bdi>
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
