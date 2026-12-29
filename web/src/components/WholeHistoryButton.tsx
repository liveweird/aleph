import { Anchor } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { usePeriod } from "../hooks/usePeriod";
import { PERIOD_CONTROL_ID } from "../utils/period";

/** Back to the whole history. It goes away with the period, so the control that chooses one takes the focus. */
export default function WholeHistoryButton() {
  const { t } = useTranslation();
  const { setPeriod } = usePeriod();
  return (
    <Anchor
      component="button"
      type="button"
      size="sm"
      underline="always"
      onClick={() => {
        setPeriod(undefined);
        document.getElementById(PERIOD_CONTROL_ID)?.focus();
      }}
    >
      {t("period.backToWhole")}
    </Anchor>
  );
}
