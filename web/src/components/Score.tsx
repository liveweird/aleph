import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { formatCount } from "../utils/format";

/**
 * A cognitive score. There is one score per function, so the part of it that stands in lambdas, such as the handlers a
 * function registers, is said beside it wherever there is one.
 */
export default function Score({ score }: { score: { cognitive: number; inPassed: number } }) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  return (
    <>
      {count(score.cognitive)}
      {score.inPassed > 0 && (
        <Text span size="xs" c="dimmed">
          {t("measures.inLambdas", { value: count(score.inPassed) })}
        </Text>
      )}
    </>
  );
}
