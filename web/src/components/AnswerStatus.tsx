import { Box, Text, VisuallyHidden } from "@mantine/core";
import { useTranslation } from "react-i18next";

/**
 * How many elements a query found, said where assistive technology hears it as it comes: the region is there before the
 * answer. Where nothing is shown the sentence is only announced, since the empty state says it on the screen.
 */
export default function AnswerStatus({
  total,
  hidden = false,
  hint,
  strong = false,
}: {
  /** Undefined while there is no answer to count. */
  total: number | undefined;
  /** Whether something of an empty answer is hidden by the switches. */
  hidden?: boolean;
  /** A sentence after the count. */
  hint?: string;
  strong?: boolean;
}) {
  const { t } = useTranslation();
  const counted = total !== undefined && total > 0;
  return (
    // Out of the flow while it shows nothing, so that it takes no room between what is around it.
    <Box role="status" pos={counted ? undefined : "absolute"}>
      {counted && (
        <Text size="sm" fw={strong ? 600 : undefined}>
          {t("query.found", { count: total })}
          {hint && ` ${hint}`}
        </Text>
      )}
      {total === 0 && <VisuallyHidden>{t(hidden ? "query.emptyHidden" : "query.empty")}</VisuallyHidden>}
    </Box>
  );
}
