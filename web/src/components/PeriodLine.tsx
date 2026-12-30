import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { usePeriod } from "../hooks/usePeriod";
import { periodDays, periodSentence } from "../utils/period";
import WholeHistoryButton from "./WholeHistoryButton";

/** Under the pages of a repository: which days its history numbers count, and the way back. */
export default function PeriodLine({ commitTime }: { commitTime: number }) {
  const { t, i18n } = useTranslation();
  const { period } = usePeriod();
  if (!period) return null;
  return (
    <Text size="sm">
      {periodSentence(t, periodDays(period, commitTime), i18n.resolvedLanguage, period.last !== undefined)}{" "}
      {t("period.evenly")} <WholeHistoryButton />
    </Text>
  );
}
