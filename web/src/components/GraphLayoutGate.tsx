import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Button, Paper, Stack, Text, Title } from "@mantine/core";
import { LAYOUT_DEADLINE_MS } from "../hooks/useGraphLayoutWorker";

export type GraphLayoutGateProps =
  | { kind: "computing" }
  | { kind: "failed"; timedOut: boolean; onRetry: () => void }
  | { kind: "large"; nodes: number; edges: number; onShowAll: () => void };

/**
 * What stands instead of the canvas while there is nothing to draw: the layout still running in the worker, the layout
 * failed or out of time (each under its own title, with Retry), or the large-graph gate asking before it lays out a
 * graph with too many elements (`utils/graphGate.ts`).
 */
export default function GraphLayoutGate(props: GraphLayoutGateProps) {
  const { t } = useTranslation();
  const titleId = useId();
  if (props.kind === "computing") {
    return (
      <Text role="status" size="sm" c="dimmed" style={{ flexShrink: 0 }}>
        {t("graph.layout.computing")}
      </Text>
    );
  }
  if (props.kind === "failed") {
    return (
      <Alert
        color="red"
        variant="light"
        title={t(props.timedOut ? "graph.layout.failedTitle" : "graph.layout.errorTitle")}
        style={{ flexShrink: 0 }}
      >
        <Stack gap="xs" align="flex-start">
          <Text size="sm">
            {props.timedOut
              ? t("graph.layout.timedOut", { seconds: LAYOUT_DEADLINE_MS / 1000 })
              : t("graph.layout.error")}
          </Text>
          <Button variant="default" size="xs" onClick={props.onRetry}>
            {t("graph.layout.retry")}
          </Button>
        </Stack>
      </Alert>
    );
  }
  return (
    <Paper withBorder radius="md" p="lg" role="region" aria-labelledby={titleId} style={{ flexShrink: 0 }}>
      <Stack gap="sm" align="flex-start">
        <Title order={3} id={titleId}>
          {t("graph.layout.large.title")}
        </Title>
        <Text size="sm">{t("graph.layout.large.body", { nodes: props.nodes, edges: props.edges })}</Text>
        <Button size="xs" variant="default" onClick={props.onShowAll}>
          {t("graph.layout.large.showAll")}
        </Button>
        <Text size="xs" c="dimmed">
          {t("graph.layout.large.hint")}
        </Text>
      </Stack>
    </Paper>
  );
}
