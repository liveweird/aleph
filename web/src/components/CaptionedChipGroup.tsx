import { type ReactNode } from "react";
import { Group, Text } from "@mantine/core";

/**
 * A chip row under a visible caption. It stands alone in a toolbar, with nothing else to say what the chips are:
 * `role="group"` with `aria-label` gives it that name, and the dimmed caption shows the same word.
 */
export default function CaptionedChipGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Group gap={6} role="group" aria-label={label} wrap="wrap" align="center">
      <Text size="xs" fw={500} c="dimmed">
        {label}
      </Text>
      {children}
    </Group>
  );
}
