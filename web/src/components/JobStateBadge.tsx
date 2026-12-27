import { Badge } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { IndexJobStatus } from "../api/indexJobs";
import { JOB_STATUS_LABELS } from "../utils/indexLabels";

// A running job takes the accent; the rest follow the app's success, failure and neutral colours.
const COLORS: Record<IndexJobStatus, "gray" | "aleph" | "teal" | "red"> = {
  PENDING: "gray",
  RUNNING: "aleph",
  SUCCEEDED: "teal",
  FAILED: "red",
  CANCELLED: "gray",
};

export default function JobStateBadge({ status }: { status: IndexJobStatus }) {
  const { t } = useTranslation();
  return (
    // Never cut to fit a narrow column: the word is the state.
    <Badge color={COLORS[status]} variant="light" miw="max-content">
      {t(JOB_STATUS_LABELS[status])}
    </Badge>
  );
}
