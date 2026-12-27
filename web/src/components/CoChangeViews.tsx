import { Button, Group, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { CO_CHANGE_VIEW_NAMES, CO_CHANGE_VIEWS, type CoChangeViewName } from "../utils/coChanges";

/** The questions the list of pairs answers. Pressed is the one it is answering now, with what it shows. */
export default function CoChangeViews({
  active,
  onChoose,
}: {
  active: CoChangeViewName | undefined;
  onChoose: (view: CoChangeViewName) => void;
}) {
  const { t } = useTranslation();
  return (
    <Stack gap={6}>
      <Group gap="xs" role="group" aria-label={t("measures.views")}>
        {CO_CHANGE_VIEW_NAMES.map((name) => (
          <Button
            key={name}
            size="compact-md"
            variant={name === active ? "light" : "default"}
            aria-pressed={name === active}
            onClick={() => onChoose(name)}
          >
            {t(CO_CHANGE_VIEWS[name].label)}
          </Button>
        ))}
      </Group>
      {active && <Text size="sm">{t(CO_CHANGE_VIEWS[active].why)}</Text>}
    </Stack>
  );
}
