import type { ReactNode } from "react";
import { Box, Button, Stack, Text } from "@mantine/core";
import { IconTopologyStar3 } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { Revision } from "../api/revisions";
import type { useGraphFilterState } from "../hooks/useGraphFilterState";
import type { GraphElement } from "../utils/graphModel";
import { MAP_MEASURE_STYLES, type MapMeasure } from "../utils/mapMeasures";
import { missingMeasureLabel } from "../utils/measures";
import EmptyState from "./EmptyState";
import LoadingBlock from "./LoadingBlock";

/** How faint the picture before the one asked for is drawn. */
export const STALE_OPACITY = 0.45;

/** Says why every box is hatched, where every box is: else the reader would have to guess. */
export function NothingMarked({
  measure,
  nodes,
  revision,
}: {
  measure: MapMeasure;
  nodes: readonly GraphElement[];
  revision: Revision | undefined;
}) {
  const { t } = useTranslation();
  const inside = nodes.filter((node) => !node.context && !node.external);
  const { of } = MAP_MEASURE_STYLES[measure];
  if (!revision || inside.length === 0 || inside.some((node) => of(node) !== undefined)) return null;
  const canHave = inside.some((node) => node.category === "FILE" || node.category === "TYPE");
  const otherwise = measure === "recentReaching" && !canHave ? "graph.mark.onlyFiles" : "graph.mark.nothing";
  return (
    <Text size="xs" c="dimmed">
      {t(missingMeasureLabel(measure, revision) ?? otherwise)}
    </Text>
  );
}

const EMPTIED = {
  categories: "graph.state.emptied.categories",
  kinds: "graph.state.emptied.kinds",
  certainties: "graph.state.emptied.certainties",
} as const;

/** In the place of a picture that the filters ask nothing of: which lists are switched off, and the way back. */
export function EmptiedPicture({ filters }: { filters: ReturnType<typeof useGraphFilterState> }) {
  const { t } = useTranslation();
  return (
    <Stack gap={4} align="center">
      <EmptyState icon={IconTopologyStar3} label={filters.emptied.map((list) => t(EMPTIED[list])).join(" ")} />
      <Button variant="default" size="xs" onClick={filters.reset}>
        {t("graph.filter.reset")}
      </Button>
    </Stack>
  );
}

/** The canvas fills what the window has left, and stays usable on a low one. */
export default function GraphPicture({
  stale = false,
  faded = false,
  children,
}: {
  /** Whether what is shown is the picture before the one asked for, which is on its way. */
  stale?: boolean;
  /** Whether it is the picture before one that will not come. */
  faded?: boolean;
  children: ReactNode;
}) {
  return (
    <Box flex={1} mih="24rem" pos="relative" display="flex" style={{ flexDirection: "column" }} aria-busy={stale}>
      {stale && (
        <Box pos="absolute" top={8} left={0} right={0} style={{ zIndex: 5, pointerEvents: "none" }}>
          <LoadingBlock py={0} />
        </Box>
      )}
      <Box flex={1} display="flex" opacity={stale || faded ? STALE_OPACITY : undefined} style={{ flexDirection: "column" }}>
        {children}
      </Box>
    </Box>
  );
}
