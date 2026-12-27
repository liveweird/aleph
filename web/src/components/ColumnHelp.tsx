import { useState } from "react";
import { ActionIcon, Popover, Text } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

/** What the numbers of a column are, said when its button is pressed, as `CertaintyBadge` says what its words mean. */
export default function ColumnHelp({ column, children }: { column: string; children: string }) {
  const { t } = useTranslation();
  const [opened, setOpened] = useState(false);
  return (
    // Not in a portal, so that it is read right after its button; fixed, so that the table's scroller does not cut it.
    <Popover
      opened={opened}
      onChange={setOpened}
      width={280}
      shadow="md"
      withArrow
      withinPortal={false}
      floatingStrategy="fixed"
      position="bottom"
    >
      <Popover.Target>
        <ActionIcon
          variant="subtle"
          color="gray"
          size={24}
          aria-label={t("measures.column.about", { column })}
          onClick={() => setOpened(!opened)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpened(false);
          }}
        >
          <IconInfoCircle size={14} aria-hidden="true" />
        </ActionIcon>
      </Popover.Target>
      <Popover.Dropdown>
        <Text size="xs" fw={400} c="var(--mantine-color-text)" ta="left" style={{ whiteSpace: "normal" }}>
          {children}
        </Text>
      </Popover.Dropdown>
    </Popover>
  );
}
