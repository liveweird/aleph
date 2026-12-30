import { useId } from "react";
import { Stack, Switch, Text } from "@mantine/core";

/** A switch that shows what a list leaves out, with a sentence of how much that is while something stays out. */
export default function ShownSwitch({
  label,
  checked,
  onChange,
  leftOut,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** The whole sentence, worded by the caller. */
  leftOut?: string;
}) {
  const id = useId();
  return (
    <Stack gap={2}>
      <Switch
        size="xs"
        label={label}
        checked={checked}
        aria-describedby={leftOut === undefined ? undefined : id}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      {leftOut !== undefined && (
        // Beside the switch and not in its label, which would make the count a part of its name.
        <Text id={id} size="xs" c="dimmed">
          {leftOut}
        </Text>
      )}
    </Stack>
  );
}
