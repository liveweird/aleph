import { Alert } from "@mantine/core";
import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import { usePeriod } from "../hooks/usePeriod";

/** Said beside what does not follow the chosen period, and only while one is chosen. */
export default function WholeHistoryNote({ words = "period.wholeOnly" }: { words?: ParseKeys }) {
  const { t } = useTranslation();
  const { period } = usePeriod();
  if (!period) return null;
  return (
    <Alert color="gray" variant="light">
      {t(words)}
    </Alert>
  );
}
