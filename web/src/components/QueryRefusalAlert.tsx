import { Alert } from "@mantine/core";
import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import { ApiError } from "../api/http";
import type { BudgetWait } from "../hooks/useBudgetWait";
import { queryRefusal, type QueryRefusal } from "../utils/queryRefusal";
import { loadErrorMessage } from "../utils/saveError";

const WORDS: Record<Exclude<QueryRefusal, "spent">, ParseKeys> = {
  invalid: "query.refused.invalid",
  broad: "query.refused.broad",
  slow: "query.refused.slow",
};

/**
 * Why a query has no answer: a refusal in words that say what helps, by the problem's `type`, or a failure like any
 * other. [deadline] is when query time is back, where it was used up.
 */
export default function QueryRefusalAlert({
  error,
  deadline,
  budget,
}: {
  error: unknown;
  deadline: number;
  budget: BudgetWait;
}) {
  const { t } = useTranslation();
  const refusal = queryRefusal(error);
  if (!refusal) {
    return (
      <Alert color="red" variant="light" title={t("query.failed")}>
        {loadErrorMessage(error, t)}
      </Alert>
    );
  }
  let words: string;
  if (refusal !== "spent") words = t(WORDS[refusal]);
  else if (budget.passed >= deadline) words = t("query.refused.back");
  // The seconds as the server said them: a count that ran down would be announced again at every step.
  else words = t("query.refused.spent", { count: (error as ApiError).retryAfter ?? 1 });
  return (
    <Alert color="red" variant="light" title={t("query.refused.title")}>
      {words}
    </Alert>
  );
}
