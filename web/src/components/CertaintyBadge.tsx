import { useState } from "react";
import { Badge, Popover, Stack, Text, UnstyledButton } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { CERTAINTY_LABELS } from "../utils/graphLabels";
import { CERTAINTIES, type Certainty } from "../utils/graphModel";
import { certaintyDash, edgeStroke } from "../utils/graphStyles";
import classes from "../theme.module.css";

const EXPLANATIONS = {
  EXACT: "graph.explain.EXACT",
  CONTAINER: "graph.explain.CONTAINER",
  CANDIDATE: "graph.explain.CANDIDATE",
} as const;

/** The line the graph draws for [certainty]. */
export function CertaintyLine({ certainty }: { certainty: Certainty }) {
  return (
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
  );
}

/** How sure a dependency is, as its line and a word; pressing it says what the three words mean. */
export default function CertaintyBadge({ certainty }: { certainty: Certainty }) {
  const { t } = useTranslation();
  const [opened, setOpened] = useState(false);
  return (
    // Not in a portal: a dialog around the badge keeps the focus and the clicks inside itself.
    <Popover
      opened={opened}
      onChange={setOpened}
      width={280}
      shadow="md"
      withArrow
      withinPortal={false}
      position="bottom-start"
    >
      <Popover.Target>
        <UnstyledButton
          className={classes.certaintyButton}
          aria-label={t("graph.explain.button", { certainty: t(CERTAINTY_LABELS[certainty]) })}
          onClick={() => setOpened(!opened)}
          // Escape closes the explanation alone: Mantine's dialogs leave a key with this mark to its target.
          data-mantine-stop-propagation={opened}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpened(false);
          }}
        >
          <Badge variant="default" leftSection={<CertaintyLine certainty={certainty} />} tt="none">
            {t(CERTAINTY_LABELS[certainty])}
          </Badge>
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="xs">
          {CERTAINTIES.map((one) => (
            <Text key={one} size="xs" fw={one === certainty ? 600 : 400}>
              {t(EXPLANATIONS[one])}
            </Text>
          ))}
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
