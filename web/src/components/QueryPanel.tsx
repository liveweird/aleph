import { useEffect } from "react";
import { Paper } from "@mantine/core";
import { usePeriod } from "../hooks/usePeriod";
import type { QuerySectionState } from "../hooks/useQuerySection";
import { queryFragment } from "../utils/queryFragment";
import QueryBar from "./QueryBar";

/** The pages a query is asked on, and what the link from each to the other says. */
const OTHER = {
  elements: { page: "graph", words: "query.showGraph" },
  graph: { page: "elements", words: "query.showList" },
} as const;

function OpenPanel({
  section,
  repositoryId,
  page,
  waiting,
}: {
  section: QuerySectionState;
  repositoryId: number;
  page: keyof typeof OTHER;
  waiting: boolean;
}) {
  const { focusRequest, focused, applied } = section;
  const { keep } = usePeriod();
  // The bar has taken it in as it rendered.
  useEffect(() => {
    if (focusRequest) focused();
  }, [focusRequest, focused]);
  return (
    <Paper id={section.panelId} withBorder radius="md" p="sm" bg="var(--mantine-color-default-hover)">
      <QueryBar
        draft={section.draft}
        onDraft={section.setDraft}
        onRun={section.run}
        onClear={section.clear}
        applied={applied !== undefined}
        waiting={waiting}
        focusRequest={focusRequest}
        other={
          applied === undefined
            ? undefined
            : { to: keep(`/repositories/${repositoryId}/${OTHER[page].page}${queryFragment(applied)}`), words: OTHER[page].words }
        }
      />
    </Paper>
  );
}

/** The open section that asks with a query, on the element list or on the graph. */
export default function QueryPanel(props: Parameters<typeof OpenPanel>[0]) {
  return props.section.open ? <OpenPanel {...props} /> : null;
}
