import { Text } from "@mantine/core";

/** Why something is not shown, where showing nothing would read as none. */
export default function NotComputed({ children }: { children: string }) {
  return (
    <Text size="sm" c="dimmed">
      {children}
    </Text>
  );
}
