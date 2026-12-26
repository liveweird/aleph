import { type ReactNode } from "react";
import { ActionIcon, Menu } from "@mantine/core";
import { IconDotsVertical } from "@tabler/icons-react";

/**
 * The per-row actions menu: an icon-only kebab trigger whose accessible name the caller supplies
 * in full ("Operations for {{name}}") — tests locate rows by that name. The caller owns the items
 * (`Menu.Item`, `Menu.Divider`); this component owns only the trigger's shape, so every table's
 * kebab is the same control. A menu that fits neither below nor above its row is moved to stay
 * inside the window, and scrolls when the window is shorter than the menu. The cell around it is
 * `Table.Td style={{ width: 1 }} ta="right"`.
 */
export default function RowActionsMenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Menu middlewares={{ flip: true, shift: { crossAxis: true, padding: 8 } }}>
      <Menu.Target>
        <ActionIcon size="sm" aria-label={label}>
          <IconDotsVertical size={16} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown mah="calc(100dvh - 16px)" style={{ overflowY: "auto" }}>
        {children}
      </Menu.Dropdown>
    </Menu>
  );
}
