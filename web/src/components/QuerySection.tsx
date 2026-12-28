import { useId, useState } from "react";
import { Paper } from "@mantine/core";
import { IconTerminal2 } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { queryElementsKey } from "../api/queries";
import { useQueryDraft, type AppliedQuery } from "../hooks/useAppliedQuery";
import QueryBar from "./QueryBar";
import ToolbarToggle from "./ToolbarToggle";

/** The collapsible section "Query" of the element list, open where a query is applied. */
export default function QuerySection({
  repositoryId,
  revisionId,
  query,
  waiting,
}: {
  repositoryId: number;
  revisionId: number;
  query: AppliedQuery;
  waiting: boolean;
}) {
  const { t } = useTranslation();
  const panelId = useId();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useQueryDraft(repositoryId, query.applied);
  // It opens with a query that comes with the address, and clearing the query does not close it.
  const [open, setOpen] = useState(query.applied !== undefined);
  const [seen, setSeen] = useState(query.applied);
  if (seen !== query.applied) {
    setSeen(query.applied);
    if (query.applied !== undefined) setOpen(true);
  }

  const run = () => {
    // A refusal or a failure stays in the cache and is never retried by itself: running again is the way to ask anew.
    void queryClient.resetQueries({
      queryKey: queryElementsKey(revisionId, draft),
      predicate: (cached) => cached.state.status === "error",
    });
    query.apply(draft);
  };

  return (
    <div>
      <ToolbarToggle
        icon={<IconTerminal2 size={16} />}
        label={t("query.section")}
        open={open}
        onClick={() => setOpen(!open)}
        count={0}
        controlsId={open ? panelId : undefined}
      />
      {open && (
        <Paper id={panelId} withBorder radius="md" p="sm" mt="sm" bg="var(--mantine-color-default-hover)">
          <QueryBar
            draft={draft}
            onDraft={setDraft}
            onRun={run}
            onClear={() => {
              setDraft("");
              query.clear();
            }}
            applied={query.applied !== undefined}
            waiting={waiting}
          />
        </Paper>
      )}
    </div>
  );
}
