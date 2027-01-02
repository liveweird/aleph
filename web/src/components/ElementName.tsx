import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import CodeText from "./CodeText";

/** An element's name, or the words for a declaration that has none, such as an anonymous type. */
export default function ElementName({ name, breaks }: { name: string; breaks?: boolean }) {
  const { t } = useTranslation();
  if (name !== "") return <CodeText text={name} breaks={breaks} />;
  return (
    <Text span inherit fs="italic">
      {t("elements.unnamed")}
    </Text>
  );
}
