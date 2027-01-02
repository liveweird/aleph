import { Text, VisuallyHidden } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { formatCount } from "../utils/format";
import type { Access } from "../utils/tables";
import classes from "./Endpoints.module.css";
import TableName from "./TableName";
import { AccessMark } from "./TableUseMark";

const WORDS = {
  READS: { does: "endpoints.chip.read", possibly: "endpoints.chip.possibleRead" },
  WRITES: { does: "endpoints.chip.write", possibly: "endpoints.chip.possibleWrite" },
} as const;

/**
 * A table that is led to, with how: a circle for reads and a square for writes, hollow where only possible, which a word
 * says as well.
 */
export default function EndpointTableChip({
  table,
  holder,
  accesses,
  more = 0,
  users = 0,
  onOpen,
}: {
  table: { id: number; name: string };
  holder?: string;
  accesses: { access: Access; possible: boolean }[];
  /** How many other functions use the table in the same way, which the way does not go to. */
  more?: number;
  /** How many functions use the table in this way, where no way is shown to any of them. */
  users?: number;
  onOpen: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const possible = accesses.filter((one) => one.possible);
  return (
    <span className={classes.chip}>
      {accesses.map((one) => (
        <span key={one.access}>
          <AccessMark access={one.access} hollow={one.possible} />
          <VisuallyHidden>{t(WORDS[one.access].does)} </VisuallyHidden>
        </span>
      ))}
      <TableName table={table} holder={holder} onOpen={onOpen} size="xs" breaks />
      {possible.length > 0 && (
        <Text component="span" size="xs" c="dimmed">
          {possible.length === accesses.length ? t("endpoints.chip.possible") : t(WORDS[possible[0].access].possibly)}
        </Text>
      )}
      {more > 0 && (
        <Text component="span" size="xs" c="dimmed">
          {t("endpoints.chip.more", { count: more, value: formatCount(more, i18n.resolvedLanguage) })}
        </Text>
      )}
      {users > 0 && (
        <Text component="span" size="xs" c="dimmed">
          {t("endpoints.chip.used", { count: users, value: formatCount(users, i18n.resolvedLanguage) })}
        </Text>
      )}
    </span>
  );
}
