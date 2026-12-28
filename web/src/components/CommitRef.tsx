import { Box, Text, type TextProps } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useSourceScope } from "../hooks/useSourceScope";
import { shortCommit } from "../utils/commit";
import { commitUrl } from "../utils/sourceLinks";
import ExternalSourceLink from "./ExternalSourceLink";

/**
 * A commit by the start of its id, with the way to it in the source control where there is one. Every commit id on
 * screen is written here. A commit's page needs no revision: the id says all.
 */
export default function CommitRef({ commit, length, ...text }: TextProps & { commit: string; length?: number }) {
  const { t } = useTranslation();
  const { source } = useSourceScope();
  const short = shortCommit(commit, length);
  const href = source && commitUrl(source, commit);
  const words = (
    <Text span inherit title={commit} {...text}>
      {short}
    </Text>
  );
  if (!href) return words;
  return (
    <Box component="span" style={{ display: "inline-flex", alignItems: "center", gap: 4, verticalAlign: "bottom" }}>
      {words}
      <ExternalSourceLink href={href} label={t("common.source.openCommit", { commit: short, repository: source.repository })} />
    </Box>
  );
}
