import { useMemo, useState, type ReactNode } from "react";
import { ActionIcon, Alert, Anchor, Group, Stack, Text, Title } from "@mantine/core";
import { IconChevronDown, IconChevronRight } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import { getTableUses, type TableRelation, type Tables, type TableSummary, type TableUse } from "../api/tables";
import { usePeriod } from "../hooks/usePeriod";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { tableEndpointsPath } from "../utils/endpoints";
import { packageNames, type Named } from "../utils/fileGroups";
import { formatCount } from "../utils/format";
import { revealHidden } from "../utils/hiddenText";
import { loadErrorMessage } from "../utils/saveError";
import {
  ACCESSES,
  accessUses,
  allPackages,
  linksOf,
  unplaced,
  type Access,
  type AccessUses,
  type FileUses,
} from "../utils/tables";
import CertaintyBadge from "./CertaintyBadge";
import CodeText from "./CodeText";
import ElementLink from "./ElementLink";
import LoadingBlock from "./LoadingBlock";
import PackageName from "./PackageName";
import SourcePlace, { PlaceLink } from "./SourcePlace";
import TableName from "./TableName";
import classes from "./Tables.module.css";
import { AccessMark } from "./TableUseMark";

/** What was looked at where no use was found: all the code, that outside tests, or only the uses of a cut list. */
type Looked = "all" | "outsideTests" | "listed";

/** What the heading of each access says: where some use is sure, where all are candidates, and where there is none. */
const HEADINGS = {
  READS: {
    declarations: "tables.panel.reading",
    sure: "tables.panel.readIn",
    possible: "tables.panel.possiblyReadIn",
    none: { all: "tables.panel.notRead", outsideTests: "tables.panel.notReadOutsideTests", listed: "tables.panel.notReadListed" },
  },
  WRITES: {
    declarations: "tables.panel.writing",
    sure: "tables.panel.writtenIn",
    possible: "tables.panel.possiblyWrittenIn",
    none: {
      all: "tables.panel.notWritten",
      outsideTests: "tables.panel.notWrittenOutsideTests",
      listed: "tables.panel.notWrittenListed",
    },
  },
} as const satisfies Record<
  Access,
  { declarations: ParseKeys; sure: ParseKeys; possible: ParseKeys; none: Record<Looked, ParseKeys> }
>;

/** One declaration that uses the table: where in its file, how sure, and what the use rests on. */
function Declaration({ use, onOpen }: { use: TableUse; onOpen: (elementId: number) => void }) {
  const { t, i18n } = useTranslation();
  const lines = use.lines.map((line) => formatCount(line, i18n.resolvedLanguage)).join(", ");
  return (
    <Group component="li" gap="4px 8px">
      <ElementLink element={{ id: use.sourceId, name: use.sourceName }} onOpen={onOpen} size="xs" />
      {use.lines.length > 0 && (
        <Group component="span" gap={2} wrap="nowrap">
          <Text component="span" size="xs" c="dimmed">
            {t("tables.panel.lines", { count: use.lines.length, lines })}
          </Text>
          <PlaceLink path={use.path} lineStart={use.lines[0]} />
        </Group>
      )}
      {use.certainty !== "EXACT" && <CertaintyBadge certainty={use.certainty} />}
      {use.note !== undefined && (
        <Text component="span" size="xs" c="dimmed">
          <CodeText text={use.note} />
        </Text>
      )}
    </Group>
  );
}

/**
 * A file with the declarations in it that use the table so, and a bar of how many they are: the filled part the sure
 * ones, the outlined part the candidates. Its declarations are listed on demand.
 */
function FileRow({
  file,
  access,
  most,
  onOpen,
}: {
  file: FileUses;
  access: Access;
  /** The most declarations of any file here, which the bars are measured against. */
  most: number;
  onOpen: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const name = file.path.slice(file.path.lastIndexOf("/") + 1);
  const part = (declarations: number) => `${(4 * declarations) / most}rem`;
  return (
    <div>
      <div className={classes.file}>
        <ActionIcon
          size="xs"
          aria-expanded={open}
          aria-label={t(HEADINGS[access].declarations, { file: revealHidden(name) })}
          onClick={() => setOpen(!open)}
        >
          {open ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
        </ActionIcon>
        <Text component="div" size="xs" miw={0}>
          <SourcePlace path={file.path} shown={name} elementId={file.fileId} onOpen={onOpen} />
        </Text>
        <Text component="div" size="xs" c="dimmed" className={classes.weight}>
          <span className={classes.bar} data-access={access} aria-hidden="true">
            {file.sure > 0 && <span className={classes.filled} style={{ inlineSize: part(file.sure) }} />}
            {file.possible > 0 && <span className={classes.outlined} style={{ inlineSize: part(file.possible) }} />}
          </span>
          {file.sure > 0 && <span>{count(file.sure)}</span>}
          {file.possible > 0 && <span>{t("indexing.candidates", { value: count(file.possible) })}</span>}
        </Text>
      </div>
      {open && (
        <Stack component="ul" gap={4} my={4} className={classes.declarations} style={{ listStyle: "none" }}>
          {file.uses.map((use) => (
            <Declaration key={`${use.sourceId} ${use.certainty}`} use={use} onOpen={onOpen} />
          ))}
        </Stack>
      )}
    </div>
  );
}

/** Who reads, or who writes: the files, under their packages. */
function AccessSection({
  access,
  found,
  own,
  most,
  names,
  looked,
  onOpen,
}: {
  access: Access;
  looked: Looked;
  found: AccessUses;
  own: number;
  most: number;
  names: Map<number, Named>;
  onOpen: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const value = (count: number) => ({ count, value: formatCount(count, i18n.resolvedLanguage) });
  const { sureFiles, possibleFiles, packages } = found;
  const words = HEADINGS[access];
  let heading: string;
  if (sureFiles > 0) {
    heading = t(words.sure, value(sureFiles));
    if (possibleFiles > 0) heading += `, ${t("tables.panel.more", value(possibleFiles))}`;
  } else {
    heading = possibleFiles > 0 ? t(words.possible, value(possibleFiles)) : t(words.none[looked]);
  }
  return (
    <Stack gap={6}>
      <Group gap={6} wrap="nowrap">
        {/* A hollow mark means candidates, so where nothing is found there is none. */}
        {packages.length > 0 && <AccessMark access={access} hollow={sureFiles === 0} />}
        <Title order={4} size="h6">
          {heading}
        </Title>
      </Group>
      {packages.map((held) => (
        <Stack key={held.packageId} gap={2}>
          <Text size="xs" fw={600}>
            <PackageName named={names.get(held.packageId)!} form="short" leadsTo={{ id: held.packageId, onOpen }} />
            {held.packageId === own && (
              <Text span inherit fw={400} fs="italic" c="dimmed">
                {" "}
                {t("tables.panel.own")}
              </Text>
            )}
          </Text>
          {held.files.map((file) => (
            <FileRow key={file.fileId} file={file} access={access} most={most} onOpen={onOpen} />
          ))}
        </Stack>
      ))}
    </Stack>
  );
}

/** What reads and writes the table, once it is known. */
function Uses({
  revisionId,
  table,
  tests,
  packages,
  onOpen,
}: {
  revisionId: number;
  table: TableSummary;
  tests: boolean;
  packages: Tables["packages"];
  onOpen: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const { data, error } = useQuery({
    queryKey: ["revisions", revisionId, "table-uses", table.id, tests],
    queryFn: () => getTableUses(revisionId, table.id, tests),
  });
  useRevisionGone(error);
  const found = useMemo(() => {
    if (!data) return undefined;
    const names = packageNames({ packages: allPackages(packages, data.packages) });
    const sections = ACCESSES.map((access) => ({ access, ...accessUses(data.uses, access, table.packageId, names) }));
    const files = sections.flatMap((section) => section.packages.flatMap((held) => held.files));
    return { names, sections, most: Math.max(1, ...files.map((file) => file.sure + file.possible)) };
  }, [data, packages, table.packageId]);

  if (error && !data) {
    return (
      <Alert color="red" variant="light">
        {loadErrorMessage(error, t)}
      </Alert>
    );
  }
  if (!data || !found) return <LoadingBlock />;
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  let looked: Looked = tests ? "all" : "outsideTests";
  if (data.truncated) looked = "listed";
  return (
    <>
      {data.truncated && (
        <Alert color="gray" variant="light">
          {t("tables.panel.listCut", { shown: count(data.uses.length), total: count(data.totalUses) })}
        </Alert>
      )}
      {found.sections.map((section) => (
        <AccessSection
          key={section.access}
          access={section.access}
          found={section}
          own={table.packageId}
          most={found.most}
          names={found.names}
          looked={looked}
          onOpen={onOpen}
        />
      ))}
    </>
  );
}

/** One side of a table's relations: the other table, where there is one, and the declaration that says it. */
function Related({
  title,
  rows,
  tables,
  holders,
  onOpen,
}: {
  title: string;
  rows: { other: number | undefined; relation: TableRelation }[];
  tables: Map<number, TableSummary>;
  holders: Map<number, string>;
  onOpen: (elementId: number) => void;
}) {
  const { t } = useTranslation();
  let listed: ReactNode = (
    <Text size="xs" c="dimmed">
      {t("tables.panel.noTable")}
    </Text>
  );
  if (rows.length > 0) {
    listed = (
      <Stack component="ul" gap={4} p={0} m={0} style={{ listStyle: "none" }}>
        {rows.map(({ other, relation }) => (
          <Group component="li" key={`${other} ${relation.sourceId}`} gap="4px 8px">
            {other === undefined ? (
              <Text component="span" size="xs" c="dimmed">
                {t("tables.panel.unplaced")}
              </Text>
            ) : (
              <TableName table={tables.get(other)!} holder={holders.get(other)} onOpen={onOpen} size="xs" />
            )}
            <ElementLink element={{ id: relation.sourceId, name: relation.sourceName }} onOpen={onOpen} size="xs" fw={400} />
            {relation.certainty !== "EXACT" && <CertaintyBadge certainty={relation.certainty} />}
          </Group>
        ))}
      </Stack>
    );
  }
  return (
    <Stack gap={6}>
      <Title order={4} size="h6">
        {title}
      </Title>
      {listed}
    </Stack>
  );
}

/**
 * The chosen table: where it is written, the files and declarations that write and read it, and the tables it is related
 * to. Every name in it is a link, and a plain click on one opens the element's panel.
 */
export default function TableUsePanel({
  repositoryId,
  revisionId,
  tableId,
  data,
  tests,
  holders,
  onOpen,
}: {
  repositoryId: number;
  revisionId: number;
  /** The chosen table, as the address says it. */
  tableId: number | undefined;
  data: Tables;
  tests: boolean;
  holders: Map<number, string>;
  onOpen: (elementId: number) => void;
}) {
  const { t } = useTranslation();
  const { keep } = usePeriod();
  const tables = useMemo(() => new Map(data.tables.map((table) => [table.id, table])), [data.tables]);
  const table = tableId === undefined ? undefined : tables.get(tableId);

  if (!table) {
    return (
      <Stack gap="xs">
        <Title order={3} size="h5">
          {t("tables.panel.none")}
        </Title>
        <Text size="sm" c="dimmed">
          {t(tableId === undefined ? "tables.panel.hint" : "tables.panel.notListed")}
        </Text>
      </Stack>
    );
  }

  const links = linksOf(data.relations);
  const refersTo = links.filter((link) => link.fromId === table.id).map((link) => ({ other: link.toId, relation: link.relation }));
  const referredBy = [
    ...links.filter((link) => link.toId === table.id).map((link) => ({ other: link.fromId, relation: link.relation })),
    ...unplaced(data.relations)
      .filter((relation) => relation.toTableId === table.id)
      .map((relation) => ({ other: undefined, relation })),
  ];
  return (
    // Keyed by the table: nothing opened in one stays open for the next.
    <Stack key={table.id} gap="md">
      <Stack gap={2}>
        <Title order={3} size="h5">
          <TableName table={table} onOpen={onOpen} size="md" fw={600} />
        </Title>
        <Text size="xs">
          <ElementLink element={{ id: table.holderId, name: table.holderName }} onOpen={onOpen} size="xs" fw={400} />
        </Text>
        <Text component="div" size="xs" c="dimmed">
          <SourcePlace path={table.path} lineStart={table.line} elementId={table.fileId} onOpen={onOpen} />
        </Text>
        <Anchor
          component={RouterLink}
          to={keep(tableEndpointsPath(repositoryId, revisionId, table.id))}
          size="xs"
          underline="always"
          style={{ alignSelf: "flex-start" }}
        >
          {t("tables.panel.endpoints")}
        </Anchor>
      </Stack>
      <Uses revisionId={revisionId} table={table} tests={tests} packages={data.packages} onOpen={onOpen} />
      <Related title={t("tables.panel.refersTo")} rows={refersTo} tables={tables} holders={holders} onOpen={onOpen} />
      <Related title={t("tables.panel.referredBy")} rows={referredBy} tables={tables} holders={holders} onOpen={onOpen} />
    </Stack>
  );
}
