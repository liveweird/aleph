import { Text } from "@mantine/core";
import CodeText from "./CodeText";
import ElementLink from "./ElementLink";

/**
 * A table's name as the way to it. Where another table has the name, the link says as well what this one is written in.
 * `onOpen` is what a plain click does: the views choose the table, its own panel opens its element.
 */
export default function TableName({
  table,
  holder,
  onOpen,
  current,
  place,
  size,
  fw = 400,
  breaks,
}: {
  table: { id: number; name: string };
  holder?: string;
  onOpen: (tableId: number) => void;
  current?: boolean;
  place?: string;
  size?: string;
  fw?: number;
  breaks?: boolean;
}) {
  return (
    <ElementLink element={table} onOpen={onOpen} current={current} place={place} size={size} fw={fw} breaks={breaks}>
      {holder === undefined
        ? undefined
        : (name) => (
            <>
              {name}
              <Text span inherit c="dimmed">
                {" · "}
                <CodeText text={holder} />
              </Text>
            </>
          )}
    </ElementLink>
  );
}
