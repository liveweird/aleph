import { type ReactNode } from "react";
import { Badge, Button, Group } from "@mantine/core";
import { IconChevronDown } from "@tabler/icons-react";

/**
 * The disclosure button behind a collapsible toolbar section: a leading icon, a rotating chevron,
 * `aria-expanded`, and an `aria-controls` naming the mounted section (omitted while collapsed —
 * the section unmounts, and pointing at a nonexistent id would be worse than at none). `count`
 * renders a circular active-count badge.
 */
export default function ToolbarToggle({
  icon,
  label,
  open,
  onClick,
  count,
  controlsId,
}: {
  icon: ReactNode;
  label: string;
  open: boolean;
  onClick: () => void;
  count: number;
  controlsId?: string;
}) {
  return (
    <Button
      variant="default"
      size="xs"
      onClick={onClick}
      aria-expanded={open}
      aria-controls={controlsId}
      leftSection={icon}
      rightSection={
        <Group gap={6} wrap="nowrap" component="span">
          {count > 0 && (
            <Badge size="sm" circle variant="filled">
              {count}
            </Badge>
          )}
          <IconChevronDown
            size={16}
            style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 150ms ease" }}
          />
        </Group>
      }
    >
      {label}
    </Button>
  );
}
