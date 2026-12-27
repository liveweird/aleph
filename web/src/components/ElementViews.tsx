import { Button, Group, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { ELEMENT_VIEW_NAMES, ELEMENT_VIEWS, type ElementViewName } from "../utils/elementViews";

/** The questions the element list answers. Pressed is the one it is answering now, with why an item is where it is. */
export default function ElementViews({
  active,
  explained,
  onChoose,
}: {
  active: ElementViewName | undefined;
  /** False where the pressed view lacks its measure: its words would then describe another list. */
  explained: boolean;
  onChoose: (view: ElementViewName) => void;
}) {
  const { t } = useTranslation();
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
      {active && explained && <Text size="sm">{t(ELEMENT_VIEWS[active].why)}</Text>}
    </Stack>
  );
}
