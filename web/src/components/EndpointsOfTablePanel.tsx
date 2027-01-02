import { Anchor, Group, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import type { EndpointTable } from "../api/endpoints";
import { usePeriod } from "../hooks/usePeriod";
import type { Leading } from "../utils/endpoints";
import { formatCount } from "../utils/format";
import { ACCESSES, tablePath, type Access } from "../utils/tables";
import ElementLink from "./ElementLink";
import EndpointLink from "./EndpointLink";
import TableName from "./TableName";
import { AccessMark } from "./TableUseMark";

/** What was counted where no endpoint was found: every one, those outside test code, or only some of the listed. */
export type Looked = "all" | "outsideTests" | "counted";

/** What the heading of each access says: where some endpoint surely does it, where all only possibly, and where none. */
const HEADINGS = {
  READS: {
    sure: "endpoints.ofTable.read",
    possible: "endpoints.ofTable.possiblyRead",
    none: {
      all: "endpoints.ofTable.notRead",
      outsideTests: "endpoints.ofTable.notReadOutsideTests",
      counted: "endpoints.ofTable.notReadCounted",
    },
  },
  WRITES: {
    sure: "endpoints.ofTable.written",
    possible: "endpoints.ofTable.possiblyWritten",
    none: {
      all: "endpoints.ofTable.notWritten",
      outsideTests: "endpoints.ofTable.notWrittenOutsideTests",
      counted: "endpoints.ofTable.notWrittenCounted",
    },
  },
} as const;

interface Told {
  modules: Map<number, string>;
  /** Whether the endpoints are in more than one module, which is then told. */
  grouped: boolean;
  onChoose: (endpointId: number) => void;
  onOpen: (elementId: number) => void;
}

/** One endpoint that leads to the table: how far the table is on the way shown, and whether that way is sure. */
function Row({ one, modules, grouped, onChoose, onOpen }: Told & { one: Leading }) {
  const { t, i18n } = useTranslation();
  const { endpoint, distance, possible } = one;
  const module = endpoint.moduleId === undefined ? undefined : modules.get(endpoint.moduleId);
  const far =
    distance === 0
      ? t("endpoints.ofTable.own")
      : t("endpoints.ofTable.steps", { count: distance, value: formatCount(distance, i18n.resolvedLanguage) });
  return (
    <Group component="li" gap="2px 8px">
      <EndpointLink endpoint={endpoint} onOpen={onChoose} size="xs" />
      <Text component="span" size="xs" c="dimmed">
        {possible ? `${far}, ${t("endpoints.chip.possible")}` : far}
      </Text>
      {grouped && module !== undefined && (
        <ElementLink element={{ id: endpoint.moduleId!, name: module }} onOpen={onOpen} size="xs" fw={400} />
      )}
    </Group>
  );
}

function Section({ access, found, looked, ...told }: Told & { access: Access; found: Leading[]; looked: Looked }) {
  const { t, i18n } = useTranslation();
  const value = (count: number) => ({ count, value: formatCount(count, i18n.resolvedLanguage) });
  const sure = found.filter((one) => !one.possible).length;
  const possible = found.length - sure;
  let heading: string = t(HEADINGS[access].none[looked]);
  if (sure > 0) {
    heading = t(HEADINGS[access].sure, value(sure));
    if (possible > 0) heading += `, ${t("endpoints.words.more", value(possible))}`;
  } else if (possible > 0) {
    heading = t(HEADINGS[access].possible, value(possible));
  }
  return (
    <Stack gap={6}>
      <Group gap={6} wrap="nowrap">
        {/* A hollow mark means only possibly, so where nothing is found there is none. */}
        {found.length > 0 && <AccessMark access={access} hollow={sure === 0} />}
        <Title order={4} size="h6">
          {heading}
        </Title>
      </Group>
      {found.length > 0 && (
        <Stack component="ul" gap={4} p={0} m={0} style={{ listStyle: "none", overflowWrap: "anywhere" }}>
          {found.map((one) => (
            <Row key={one.endpoint.id} one={one} {...told} />
          ))}
        </Stack>
      )}
    </Stack>
  );
}

/** The way to the page of the tables with this one chosen. */
function TableLink({ repositoryId, revisionId, tableId }: { repositoryId: number; revisionId: number; tableId: number }) {
  const { t } = useTranslation();
  const { keep } = usePeriod();
  return (
    <Anchor component={RouterLink} to={keep(tablePath(repositoryId, revisionId, tableId))} size="xs" underline="always">
      {t("endpoints.ofTable.tables")}
    </Anchor>
  );
}

/**
 * The chosen table and the endpoints that can write it and read it, each with how far it is. Every name in it is a link;
 * a plain click on an endpoint shows its way.
 */
export default function EndpointsOfTablePanel({
  repositoryId,
  revisionId,
  table,
  holder,
  asked,
  found,
  looked,
  notes,
  ...told
}: Told & {
  repositoryId: number;
  revisionId: number;
  /** The chosen table, where it is listed. */
  table: EndpointTable | undefined;
  /** What it is written in, where another table has its name. */
  holder: string | undefined;
  /** Whether the address names a table at all. */
  asked: boolean;
  /** Its endpoints, by access. */
  found: Record<Access, Leading[]> | undefined;
  looked: Looked;
  /** What the lists leave out. */
  notes: string[];
}) {
  const { t } = useTranslation();
  if (!table || !found) {
    return (
      <Stack gap="xs">
        <Title order={3} size="h5">
          {t("endpoints.ofTable.none")}
        </Title>
        <Text size="sm" c="dimmed">
          {t(asked ? "endpoints.ofTable.notListed" : "endpoints.ofTable.hint")}
        </Text>
      </Stack>
    );
  }
  return (
    <Stack key={table.id} gap="md">
      <Stack gap={2} align="flex-start">
        <Title order={3} size="h5">
          <TableName table={table} holder={holder} onOpen={told.onOpen} size="md" fw={600} />
        </Title>
        <TableLink repositoryId={repositoryId} revisionId={revisionId} tableId={table.id} />
      </Stack>
      {notes.map((note) => (
        <Text key={note} size="xs" c="dimmed">
          {note}
        </Text>
      ))}
      {ACCESSES.map((access) => (
        <Section key={access} access={access} found={found[access]} looked={looked} {...told} />
      ))}
      {ACCESSES.some((access) => found[access].length === 0) && (
        <Text size="xs" c="dimmed">
          {t("endpoints.find.missed")}
        </Text>
      )}
    </Stack>
  );
}
