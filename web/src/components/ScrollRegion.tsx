import type { KeyboardEvent, ReactNode } from "react";
import { Table } from "@mantine/core";
import classes from "../theme.module.css";

/**
 * The scroller for a table that can be wider than its box and holds nothing that takes the focus: a focusable, named
 * region, so that the keyboard can reach and scroll it (axe: scrollable-region-focusable). Ported from Flow. `label` is
 * the table's own accessible name.
 */
export default function ScrollRegion({ label, minWidth, children }: { label: string; minWidth: number; children: ReactNode }) {
  const scrollHorizontally = (event: KeyboardEvent<HTMLDivElement>) => {
    if (
      event.target !== event.currentTarget ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      (event.key !== "ArrowLeft" && event.key !== "ArrowRight") ||
      event.currentTarget.scrollWidth <= event.currentTarget.clientWidth
    ) {
      return;
    }
    event.preventDefault();
    event.currentTarget.scrollBy({ left: event.key === "ArrowLeft" ? -40 : 40 });
  };

  return (
    <Table.ScrollContainer
      type="native"
      minWidth={minWidth}
      className={classes.tableScroll}
      tabIndex={0}
      role="region"
      aria-label={label}
      onKeyDown={scrollHorizontally}
    >
      {children}
    </Table.ScrollContainer>
  );
}
