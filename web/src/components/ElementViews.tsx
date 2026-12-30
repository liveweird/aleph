import { Button, Group, Stack, Text } from "@mantine/core";
import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import { ELEMENT_VIEW_NAMES, ELEMENT_VIEWS, type ElementViewName } from "../utils/elementViews";

/** What a period changes in why an item of a view is where it is. */
const IN_PERIOD: Partial<Record<ElementViewName, ParseKeys>> = {
  hotspots: "period.hotspots",
  shared: "period.shared",
};

/** The questions the element list answers. Pressed is the one it is answering now, with why an item is where it is. */
export default function ElementViews({
  active,
  explained,
  inPeriod = false,
  onChoose,
}: {
  active: ElementViewName | undefined;
  /** False where the pressed view lacks its measure: its words would then describe another list. */
  explained: boolean;
  /** Whether the list counts the changes of a period. */
  inPeriod?: boolean;
  onChoose: (view: ElementViewName) => void;
}) {
  const { t } = useTranslation();
  const also = inPeriod && active ? IN_PERIOD[active] : undefined;
  return (
    <Stack gap={6}>
      <Group gap="xs" role="group" aria-label={t("measures.views")}>
        {ELEMENT_VIEW_NAMES.map((name) => (
          <Button
            key={name}
            size="compact-md"
            variant={name === active ? "light" : "default"}
            aria-pressed={name === active}
            onClick={() => onChoose(name)}
          >
            {t(ELEMENT_VIEWS[name].label)}
          </Button>
        ))}
      </Group>
      {active && explained && (
        <Text size="sm">
          {t(ELEMENT_VIEWS[active].why)}
          {also && ` ${t(also)}`}
        </Text>
      )}
    </Stack>
  );
}
