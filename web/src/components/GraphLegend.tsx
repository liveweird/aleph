import { Button, Group, Popover, Stack, Text } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { CATEGORY_LABELS } from "../utils/graphLabels";
import { CERTAINTIES, ELEMENT_CATEGORIES, type Certainty } from "../utils/graphModel";
import { certaintyDash, edgeStroke } from "../utils/graphStyles";
import GraphCategoryGlyph from "./GraphCategoryGlyph";

const CERTAINTY_HELP: Record<Certainty, "graph.legend.EXACT" | "graph.legend.CONTAINER" | "graph.legend.CANDIDATE"> = {
  EXACT: "graph.legend.EXACT",
  CONTAINER: "graph.legend.CONTAINER",
  CANDIDATE: "graph.legend.CANDIDATE",
};

/** What the glyphs, the lines, the dashed box and the accent mean, and the keys that drive the canvas. */
export default function GraphLegend() {
  const { t } = useTranslation();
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
              <svg width={28} height={8} aria-hidden="true" style={{ flexShrink: 0 }}>
                <line
                  x1={1}
                  y1={4}
                  x2={27}
                  y2={4}
                  stroke={edgeStroke(false)}
                  strokeWidth={2}
                  strokeDasharray={certaintyDash(certainty)}
                  strokeLinecap={certainty === "CONTAINER" ? "round" : "butt"}
                />
              </svg>
              <Text size="xs">{t(CERTAINTY_HELP[certainty])}</Text>
            </Group>
          ))}
          <Text size="xs">{t("graph.legend.context")}</Text>
          <Text size="xs">{t("graph.legend.selection")}</Text>
          <Text size="xs" fw={600} mt={4}>
            {t("graph.legend.keyboard")}
          </Text>
          <Text size="xs">{t("graph.keyboard")}</Text>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
