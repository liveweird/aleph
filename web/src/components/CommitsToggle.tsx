import { useId, useState, type ComponentProps } from "react";
import { Button, Stack } from "@mantine/core";
import { useTranslation } from "react-i18next";
import CommitList from "./CommitList";

/** A button that shows a list of commits under itself; they are read when they are asked for. */
export default function CommitsToggle({
  buttonName,
  ...list
}: ComponentProps<typeof CommitList> & {
  /** Where several such buttons stand together: which one this is, starting with the word it shows. */
  buttonName?: string;
}) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);
  const listId = useId();
  return (
    <Stack gap="xs" align="stretch">
      <Button
        variant="default"
        size="compact-sm"
        style={{ alignSelf: "flex-start" }}
        aria-label={buttonName}
        aria-expanded={shown}
        aria-controls={shown ? listId : undefined}
        onClick={() => setShown(!shown)}
      >
        {t("measures.changes.show")}
      </Button>
      {shown && (
        <div id={listId}>
          <CommitList {...list} />
        </div>
      )}
    </Stack>
  );
}
