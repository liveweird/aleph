import { Anchor, Group, Stack, Text } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

/** From about here the whole picture no longer fits the screen (`.claude/docs/web/graph.md`). */
export const DENSE_EDGES = 1_000;

/**
 * What a picture holds and what it leaves out, always said and never alarming: under one mark, a sentence each. The
 * first may offer to bring back what was left out.
 */
export default function GraphNotes({
  offer,
  lines,
  flow = false,
}: {
  offer?: { words: string; action: string; onTake: () => void };
  lines: readonly string[];
  /** Short sentences share a line, for a picture that needs the height. */
  flow?: boolean;
}) {
  const { t } = useTranslation();
  if (!offer && lines.length === 0) return null;
  const Sentences = flow ? Group : Stack;
  return (
    <Group gap="xs" wrap="nowrap" align="flex-start" role="region" aria-label={t("graph.completeness.label")}>
      <IconInfoCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
      {/* In a row the sentences stand apart sideways, and as close below one another as in a column. */}
      <Sentences gap={flow ? "md" : 2} style={flow ? { rowGap: 2 } : undefined}>
        {offer && (
          <Text size="sm">
            {offer.words}{" "}
            <Anchor component="button" type="button" size="sm" underline="always" onClick={offer.onTake}>
              {offer.action}
            </Anchor>
          </Text>
        )}
        {lines.map((line) => (
          <Text key={line} size="sm" c="dimmed">
            {line}
          </Text>
        ))}
      </Sentences>
    </Group>
  );
}
