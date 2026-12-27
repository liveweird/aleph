import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import CodeText from "./CodeText";

/** An element's name, or the words for a declaration that has none, such as an anonymous type. */
export default function ElementName({ name }: { name: string }) {
  const { t } = useTranslation();
  if (name !== "") return <CodeText text={name} />;
  return (
    <Text span inherit fs="italic">
      {t("elements.unnamed")}
    </Text>
  );
}
