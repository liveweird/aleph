import type { ReactNode } from "react";
import { SimpleGrid, Text, type SimpleGridProps } from "@mantine/core";

export interface Fact {
  /** The visible word for the value; also its key, so each is used once. */
  label: string;
  value: ReactNode;
  /** A line under the value that says what the number does or does not mean. */
  hint?: string;
}

/** Named values, as a definition list. */
export default function Facts({ items, cols = { base: 1, xs: 2, md: 4 } }: { items: Fact[]; cols?: SimpleGridProps["cols"] }) {
  return (
    <SimpleGrid component="dl" cols={cols} spacing="md" m={0}>
      {items.map((item) => (
        <div key={item.label} style={{ minWidth: 0, overflowWrap: "anywhere" }}>
          <Text component="dt" size="xs" c="dimmed" fw={600}>
            {item.label}
          </Text>
          <Text component="dd" size="sm" m={0}>
            {item.value}
          </Text>
          {item.hint && (
            <Text component="dd" size="xs" c="dimmed" m={0}>
              {item.hint}
            </Text>
          )}
        </div>
      ))}
    </SimpleGrid>
  );
}
