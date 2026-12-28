import { useTranslation } from "react-i18next";
import { Text } from "@mantine/core";
import type { RepositoryResponse } from "../api/repositories";
import { SOURCE_HOST_LABELS } from "../utils/sourceLinks";
import CodeText from "./CodeText";

/** The address that counts for a repository's links, and where it came from. */
export default function SourceControlFact({ control }: { control: RepositoryResponse["sourceControl"] }) {
  const { t } = useTranslation();
  const { choice, url, host } = control;
  if (choice === "NONE") return t("repositories.source.off");
  if (url === undefined) return t("repositories.source.none");
  const from = () => {
    if (!host) return t("repositories.source.noLinks");
    const kind = t(SOURCE_HOST_LABELS[host]);
    return t(choice === "SET" ? "repositories.source.fromSet" : "repositories.source.fromDetected", { kind });
  };
  return (
    <>
      <CodeText text={url} />
      <Text span size="xs" c="dimmed" display="block">
        {from()}
      </Text>
    </>
  );
}
