import type { ReactNode } from "react";
import { Alert, List, Paper, SimpleGrid, Stack, Table, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { ResolutionTally, Revision } from "../api/revisions";
import { useKinds } from "../hooks/useKinds";
import { formatDateTime } from "../utils/dateTime";
import { formatBytes, formatCount, formatShare } from "../utils/format";
import { CATEGORY_LABELS, DEPENDENCY_LABELS } from "../utils/graphLabels";
import { CHANGE_NATURE_LABELS, COMMIT_KIND_LABELS, HISTORY_GAP_LABELS, SKIP_REASON_LABELS, UNLISTED_LABELS } from "../utils/indexLabels";
import { noReferencesRead } from "../utils/measures";
import CodeText from "./CodeText";
import CommitRef from "./CommitRef";
import DataTable from "./DataTable";
import Facts, { type Fact } from "./Facts";
import GraphCategoryGlyph from "./GraphCategoryGlyph";
import MeasuresOverview from "./MeasuresOverview";
import NotComputed from "./NotComputed";
import ScrollRegion from "./ScrollRegion";
import WholeHistoryNote from "./WholeHistoryNote";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Paper component="section" withBorder p="md">
      <Stack gap="sm">
        <Title order={3} size="h4">
          {title}
        </Title>
        {children}
      </Stack>
    </Paper>
  );
}

/** A table of numbers: the first column names the row, the rest are counts aligned to the end. */
function CountTable({
  label,
  columns,
  rows,
  minWidth = 260,
}: {
  label: string;
  columns: string[];
  rows: { key: string; name: ReactNode; counts: number[] }[];
  minWidth?: number;
}) {
  const { i18n } = useTranslation();
  return (
    <ScrollRegion label={label} minWidth={minWidth}>
      <DataTable label={label}>
        <Table.Thead>
          <Table.Tr>
            {columns.map((column, index) => (
              <Table.Th key={column} ta={index === 0 ? "left" : "right"}>
                {column}
              </Table.Th>
            ))}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((row) => (
            <Table.Tr key={row.key}>
              <Table.Td>{row.name}</Table.Td>
              {row.counts.map((count, index) => (
                <Table.Td key={columns[index + 1]} ta="right">
                  {formatCount(count, i18n.resolvedLanguage)}
                </Table.Td>
              ))}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </DataTable>
    </ScrollRegion>
  );
}

function Commit({ revision }: { revision: Revision }) {
  const { t, i18n } = useTranslation();
  const { commit } = revision;
  return (
    <Section title={t("indexing.overview.commit")}>
      <Facts
        items={[
          {
            label: t("indexing.overview.commitId"),
            value: <CommitRef commit={commit.id} ff="monospace" size="sm" />,
          },
          { label: t("indexing.overview.summary"), value: <CodeText text={commit.summary} /> },
          { label: t("indexing.overview.committed"), value: formatDateTime(commit.time, i18n.resolvedLanguage) },
          { label: t("indexing.overview.indexedAt"), value: formatDateTime(revision.indexedAt, i18n.resolvedLanguage) },
        ]}
      />
    </Section>
  );
}

function Coverage({ revision }: { revision: Revision }) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const unlisted = revision.unlisted.length > 0;
  const { withoutReferences } = revision.files;
  return (
    <Section title={t("indexing.overview.coverage")}>
      <Facts
        items={[
          {
            label: t("indexing.overview.indexed"),
            value: count(revision.files.indexed),
            hint:
              withoutReferences > 0
                ? t("indexing.overview.indexedWithoutReferences", { value: count(withoutReferences) })
                : t("indexing.overview.indexedHint"),
          },
          {
            label: t("indexing.overview.syntaxErrors"),
            value: count(revision.files.syntaxErrors),
            hint: t("indexing.overview.syntaxErrorsHint"),
          },
          {
            label: t("indexing.overview.skipped"),
            value: count(revision.files.skipped),
            hint: t("indexing.overview.skippedHint"),
          },
          {
            label: t("indexing.overview.noLanguage"),
            value: count(revision.files.noLanguage),
            hint: t("indexing.overview.noLanguageHint"),
          },
          { label: t("indexing.overview.lines"), value: count(revision.lines) },
          { label: t("indexing.overview.size"), value: formatBytes(revision.bytes, i18n.resolvedLanguage) },
        ]}
      />
      {revision.skipped.length > 0 && (
        <CountTable
          label={t("indexing.overview.skippedByReason")}
          columns={[t("indexing.overview.skipReason"), t("indexing.overview.files")]}
          rows={revision.skipped.map((row) => ({
            key: row.reason,
            name: t(SKIP_REASON_LABELS[row.reason]),
            counts: [row.count],
          }))}
        />
      )}
      {unlisted && (
        <Alert color="gray" variant="light" title={t("indexing.overview.unlistedTitle")}>
          <List size="sm">
            {revision.unlisted.map((row) => (
              <List.Item key={row.reason}>
                {t(UNLISTED_LABELS[row.reason])} {count(row.count)}
              </List.Item>
            ))}
          </List>
        </Alert>
      )}
    </Section>
  );
}

function Elements({ revision }: { revision: Revision }) {
  const { t } = useTranslation();
  const elements = revision.elements;
  return (
    <Section title={t("indexing.overview.elements")}>
      {!elements ? (
        <NotComputed>{t("indexing.overview.elementsNotComputed")}</NotComputed>
      ) : elements.length === 0 ? (
        <Text size="sm">{t("indexing.overview.noElements")}</Text>
      ) : (
        <CountTable
          label={t("indexing.overview.elements")}
          columns={[t("indexing.overview.category"), t("indexing.overview.count")]}
          rows={elements.map((row) => ({
            key: row.category,
            name: (
              <Text span size="sm" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <GraphCategoryGlyph category={row.category} />
                {t(CATEGORY_LABELS[row.category])}
              </Text>
            ),
            counts: [row.count],
          }))}
        />
      )}
      {elements && (
        <Text size="xs" c="dimmed">
          {t("indexing.overview.elementsHint")}
        </Text>
      )}
    </Section>
  );
}

function Dependencies({ revision }: { revision: Revision }) {
  const { t, i18n } = useTranslation();
  const dependencies = revision.dependencies;
  const { withoutReferences } = revision.files;
  return (
    <Section title={t("indexing.overview.dependencies")}>
      {!dependencies ? (
        <NotComputed>{t("indexing.overview.dependenciesNotComputed")}</NotComputed>
      ) : dependencies.length === 0 ? (
        !noReferencesRead(revision) && <Text size="sm">{t("indexing.overview.noDependencies")}</Text>
      ) : (
        <>
          <CountTable
            label={t("indexing.overview.dependencies")}
            minWidth={360}
            columns={[
              t("indexing.overview.category"),
              t("indexing.certainty.exact"),
              t("indexing.certainty.container"),
              t("indexing.certainty.candidate"),
            ]}
            rows={dependencies.map((row) => ({
              key: row.category,
              name: t(DEPENDENCY_LABELS[row.category]),
              counts: [row.totals.exact, row.totals.container, row.totals.candidate],
            }))}
          />
          <Text size="xs" c="dimmed">
            {t("indexing.overview.candidatesHint")}
          </Text>
        </>
      )}
      {dependencies && withoutReferences > 0 && (
        <Text size="sm">
          {t("indexing.overview.dependenciesMissing", { value: formatCount(withoutReferences, i18n.resolvedLanguage) })}
        </Text>
      )}
    </Section>
  );
}

/** Every reference ends in exactly one of these, so the shares add up to the whole. */
function outcomes(tally: ResolutionTally) {
  return [tally.exact, tally.container, tally.candidate, tally.external, tally.prefix, tally.unresolved];
}

function Resolution({ revision }: { revision: Revision }) {
  const { t, i18n } = useTranslation();
  const { dependencyKindLabel } = useKinds();
  const resolution = revision.resolution;
  if (!resolution) {
    return (
      <Section title={t("indexing.overview.resolution")}>
        <NotComputed>{t("indexing.overview.resolutionNotComputed")}</NotComputed>
      </Section>
    );
  }
  if (noReferencesRead(revision)) {
    return (
      <Section title={t("indexing.overview.resolution")}>
        <NotComputed>{t("measures.noReferences")}</NotComputed>
      </Section>
    );
  }

  const { total, byKind } = resolution;
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const share = (value: number) => {
    const percent = formatShare(value, total.references, i18n.resolvedLanguage);
    return percent === undefined ? count(value) : t("indexing.overview.share", { value: count(value), percent });
  };
  const columns = [
    t("indexing.certainty.exact"),
    t("indexing.certainty.container"),
    t("indexing.certainty.candidate"),
    t("indexing.overview.external"),
    t("indexing.overview.prefix"),
    t("indexing.overview.unresolved"),
  ];
  const facts: Fact[] = [
    { label: t("indexing.overview.references"), value: count(total.references) },
    { label: columns[0], value: share(total.exact), hint: t("indexing.overview.exactHint") },
    { label: columns[1], value: share(total.container), hint: t("indexing.overview.containerHint") },
    { label: columns[2], value: share(total.candidate), hint: t("indexing.overview.candidateHint") },
    { label: columns[3], value: share(total.external), hint: t("indexing.overview.externalHint") },
    { label: columns[4], value: share(total.prefix), hint: t("indexing.overview.prefixHint") },
    {
      label: columns[5],
      value: share(total.unresolved),
      hint: t("indexing.overview.unresolvedSplit", {
        notFound: count(total.notFound),
        receiver: count(total.receiverUnknown),
        tooMany: count(total.tooMany),
      }),
    },
  ];

  return (
    <Section title={t("indexing.overview.resolution")}>
      <Facts items={facts} />
      {byKind.length > 0 && (
        <CountTable
          label={t("indexing.overview.byKind")}
          minWidth={760}
          columns={[t("indexing.overview.kind"), t("indexing.overview.references"), ...columns]}
          rows={byKind.map((row) => ({
            key: row.kind,
            name: dependencyKindLabel(row.kind),
            counts: [row.tally.references, ...outcomes(row.tally)],
          }))}
        />
      )}
    </Section>
  );
}

/** The commits behind the revision and what they were read as, or why there are none. */
function History({ revision }: { revision: Revision }) {
  const { t, i18n } = useTranslation();
  const { history } = revision;
  const title = t("indexing.overview.history");
  const state = history?.state;
  if (state !== "COMPLETE") {
    return (
      <Section title={title}>
        <NotComputed>{t(state ? HISTORY_GAP_LABELS[state] : "indexing.overview.historyNotRead")}</NotComputed>
      </Section>
    );
  }

  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const readings = history?.readings;
  const facts: Fact[] = [
    { label: t("indexing.overview.commits"), value: count(history?.commits ?? 0) },
    { label: t("indexing.overview.changes"), value: count(history?.changes ?? 0), hint: t("indexing.overview.changesHint") },
  ];
  if (!readings) {
    return (
      <Section title={title}>
        <WholeHistoryNote />
        <Facts items={facts} />
        <NotComputed>{t("indexing.overview.readingsNotComputed")}</NotComputed>
      </Section>
    );
  }
  const { found, current, partialCommits } = readings.renames;
  facts.push(
    {
      label: t("indexing.overview.renames"),
      value: count(found),
      hint:
        partialCommits > 0
          ? t("indexing.overview.renamesPartial", { value: count(partialCommits) })
          : t("indexing.overview.renamesHint"),
    },
    {
      label: t("indexing.overview.renamedFiles"),
      value: count(current),
      hint: t("indexing.overview.renamedFilesHint"),
    },
  );
  return (
    <Section title={title}>
      <WholeHistoryNote />
      <Facts items={facts} />
      <SimpleGrid cols={{ base: 1, lg: 2 }}>
        <Stack gap="xs">
          <CountTable
            label={t("indexing.overview.commitKinds")}
            columns={[t("indexing.overview.commitKind"), t("indexing.overview.commits")]}
            rows={readings.kinds.map((row) => ({
              key: row.kind,
              name: t(COMMIT_KIND_LABELS[row.kind]),
              counts: [row.commits],
            }))}
          />
          <Text size="xs" c="dimmed">
            {t("indexing.overview.commitKindsHint")}
          </Text>
        </Stack>
        <Stack gap="xs">
          <CountTable
            label={t("indexing.overview.changeNatures")}
            columns={[t("indexing.overview.changeNature"), t("indexing.overview.changes")]}
            rows={[
              ...readings.changes.map((row) => ({
                key: row.nature,
                name: t(CHANGE_NATURE_LABELS[row.nature]),
                counts: [row.changes],
              })),
              { key: "notCompared", name: t("indexing.overview.notCompared"), counts: [readings.notCompared] },
            ]}
          />
          <Text size="xs" c="dimmed">
            {t("indexing.overview.notComparedHint")}
          </Text>
        </Stack>
      </SimpleGrid>
    </Section>
  );
}

function ProducedBy({ revision }: { revision: Revision }) {
  const { t } = useTranslation();
  return (
    <Section title={t("indexing.overview.producedBy")}>
      <Text size="sm" c="dimmed">
        {t("indexing.overview.producedByHint", { job: revision.jobId })}
      </Text>
      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <ScrollRegion label={t("indexing.overview.components")} minWidth={260}>
          <DataTable label={t("indexing.overview.components")}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t("indexing.overview.component")}</Table.Th>
                <Table.Th>{t("indexing.overview.version")}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {revision.components.map((row) => (
                <Table.Tr key={row.component}>
                  <Table.Td>
                    <CodeText text={row.component} />
                  </Table.Td>
                  <Table.Td>
                    <CodeText text={row.version} />
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </DataTable>
        </ScrollRegion>
        <CountTable
          label={t("indexing.overview.plugins")}
          columns={[t("indexing.overview.plugin"), t("indexing.overview.files")]}
          rows={revision.plugins.map((row) => ({ key: row.plugin, name: row.plugin, counts: [row.files] }))}
        />
      </SimpleGrid>
    </Section>
  );
}

/** What one revision holds and how far the reading got: every number beside what it leaves out. */
export default function RevisionOverview({ revision }: { revision: Revision }) {
  const { t } = useTranslation();
  return (
    <Stack gap="md">
      <Commit revision={revision} />
      <Section title={t("measures.title")}>
        <MeasuresOverview revision={revision} />
      </Section>
      <Coverage revision={revision} />
      <SimpleGrid cols={{ base: 1, lg: 2 }}>
        <Elements revision={revision} />
        <Dependencies revision={revision} />
      </SimpleGrid>
      <Resolution revision={revision} />
      <History revision={revision} />
      <ProducedBy revision={revision} />
    </Stack>
  );
}
