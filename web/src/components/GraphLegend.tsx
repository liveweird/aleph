import { useContext } from "react";
import { Button, Group, Popover, Stack, Text } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { GraphMarkContext } from "../hooks/useGraphNodeEvents";
import { CATEGORY_LABELS } from "../utils/graphLabels";
import { CERTAINTIES, ELEMENT_CATEGORIES, type Certainty } from "../utils/graphModel";
import { MAP_MEASURE_STYLES } from "../utils/mapMeasures";
import { CertaintyLine } from "./CertaintyBadge";
import CodeMapLegend from "./CodeMapLegend";
import GraphCategoryGlyph from "./GraphCategoryGlyph";
import WholeHistoryNote from "./WholeHistoryNote";

const CERTAINTY_HELP: Record<Certainty, "graph.legend.EXACT" | "graph.legend.CONTAINER" | "graph.legend.CANDIDATE"> = {
  EXACT: "graph.legend.EXACT",
  CONTAINER: "graph.legend.CONTAINER",
  CANDIDATE: "graph.legend.CANDIDATE",
};

/** What the glyphs, the lines, the dashed box and the accent mean, and the keys that drive the canvas. */
export default function GraphLegend({ answer = false }: { answer?: boolean }) {
  const { t } = useTranslation();
  const mark = useContext(GraphMarkContext);
  return (
    <Popover position="bottom-end" shadow="md" withArrow width={300}>
      <Popover.Target>
        <Button variant="default" size="xs" leftSection={<IconInfoCircle size={14} />}>
          {t("graph.legend.title")}
        </Button>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap={6}>
          <Text size="xs" fw={600}>
            {t("graph.legend.elements")}
          </Text>
          <Group gap="xs">
            {ELEMENT_CATEGORIES.map((category) => (
              <Group key={category} gap={4} wrap="nowrap">
                <GraphCategoryGlyph category={category} size={12} />
                <Text size="xs">{t(CATEGORY_LABELS[category])}</Text>
              </Group>
            ))}
          </Group>
          <Text size="xs" fw={600} mt={4}>
            {t("graph.legend.dependencies")}
          </Text>
          {CERTAINTIES.map((certainty) => (
            <Group key={certainty} gap={8} wrap="nowrap">
              <CertaintyLine certainty={certainty} />
              <Text size="xs">{t(CERTAINTY_HELP[certainty])}</Text>
            </Group>
          ))}
          {/* A query's answer has no scope to be outside of, and its frames say what holds what. */}
          <Text size="xs">{t(answer ? "graph.legend.frame" : "graph.legend.context")}</Text>
          {answer && (
            <>
              <Text size="xs">{t("query.graph.candidates")}</Text>
              <Text size="xs">{t("query.graph.nested")}</Text>
            </>
          )}
          <Text size="xs">{t("graph.legend.selection")}</Text>
          {mark && (
            <>
              <Text size="xs" fw={600} mt={4}>
                {t("graph.mark.legend", { measure: t(MAP_MEASURE_STYLES[mark].label) })}
              </Text>
              <CodeMapLegend measure={mark} />
              {MAP_MEASURE_STYLES[mark].inPeriod && <WholeHistoryNote />}
            </>
          )}
          <Text size="xs" fw={600} mt={4}>
            {t("graph.legend.keyboard")}
          </Text>
          <Text size="xs">{t("graph.keyboard")}</Text>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
