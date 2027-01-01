import { useMemo, type ReactNode } from "react";
import { Alert, Anchor, Box, Flex, Group, Paper, SegmentedControl, Stack, Switch, Text, Title, VisuallyHidden } from "@mantine/core";
import { IconDatabase } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { Trans, useTranslation } from "react-i18next";
import { getTables, type Tables } from "../api/tables";
import type { RepositoryResponse } from "../api/repositories";
import { useElementSelection } from "../hooks/useElementSelection";
import { useKinds } from "../hooks/useKinds";
import { useRevision } from "../hooks/useRevision";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { isBoolean, useStoredState } from "../hooks/useStoredState";
import { useTablesAddress, type TablesView } from "../hooks/useTablesAddress";
import { packageNames } from "../utils/fileGroups";
import { formatCount } from "../utils/format";
import { revealHidden } from "../utils/hiddenText";
import { loadErrorMessage } from "../utils/saveError";
import { columnsOf, filterGroups, findingsOf, groupsOf, holdersOf, usedByTables } from "../utils/tables";
import ElementPanel from "./ElementPanel";
import EmptyState from "./EmptyState";
import { STALE_OPACITY } from "./GraphPicture";
import LoadingBlock from "./LoadingBlock";
import PackageName from "./PackageName";
import TableFindings from "./TableFindings";
import TableRelationsPicture from "./TableRelationsPicture";
import classes from "./Tables.module.css";
import TablesLegend from "./TablesLegend";
import TablesList from "./TablesList";
import TableUseMatrix from "./TableUseMatrix";
import TableUsePanel from "./TableUsePanel";

/** As many rows of uses, and of relations, as `getTables` gives at most: with that many, others can be missing. */
const MOST_USES = 50_000;
const MOST_RELATIONS = 20_000;

const WORDS = {
  use: { title: "tables.matrix.title", about: "tables.matrix.about" },
  relations: { title: "tables.relations.title", about: "tables.relations.about" },
} as const;

type Address = ReturnType<typeof useTablesAddress>;

/** Why there is no table to draw, and what finds one. */
function NoTables({ plugins, tests }: { plugins: string[]; tests: boolean }) {
  const { t } = useTranslation();
  const sentences = [
    t("tables.empty.none"),
    t("tables.empty.plugins", { list: plugins.join(", ") }),
    t("tables.empty.migration"),
    ...(tests ? [] : [t("tables.empty.tests")]),
  ];
  return <EmptyState icon={IconDatabase} label={sentences.join(" ")} />;
}

/** One answer: what stands out, the picture with the panel of the chosen table beside it, and the table. */
function Answer({
  data,
  revisionId,
  address,
  tests,
  unread,
  onOpen,
}: {
  data: Tables;
  revisionId: number;
  address: Address;
  tests: boolean;
  /** The files of the revision whose references were not read: their uses are missing. */
  unread: number;
  onOpen: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const { view, tableId, outside, choose } = address;
  const read = useMemo(() => {
    const names = packageNames(data);
    const holders = holdersOf(data.tables);
    const used = usedByTables(data.uses);
    const groups = groupsOf(data.tables, names);
    return { names, holders, used, groups, columns: columnsOf(groups, used, names), findings: findingsOf(data.tables, used, names) };
  }, [data]);
  const { names, holders, used, groups } = read;
  const packageId = address.packageId !== undefined && names.has(address.packageId) ? address.packageId : undefined;
  const filtered = useMemo(
    () => (view === "use" ? filterGroups(groups, used, { outside, packageId }) : groups),
    [view, groups, used, outside, packageId],
  );
  const chosen = data.tables.find((table) => table.id === tableId);
  const usesCut = data.uses.length >= MOST_USES;
  const notes = [
    data.truncated && t("tables.truncated", { shown: count(data.tables.length), total: count(data.totalTables) }),
    usesCut && t("tables.usesCut"),
    data.relations.length >= MOST_RELATIONS && t("tables.relationsCut"),
    unread > 0 && t("indexing.overview.dependenciesMissing", { value: count(unread) }),
  ].filter((note): note is string => typeof note === "string");
  // With uses left out, a table without one here may have one.
  const findings = usesCut ? { ...read.findings, unused: [] } : read.findings;

  let picture: ReactNode;
  if (view === "relations") {
    picture = (
      <TableRelationsPicture
        groups={groups}
        relations={data.relations}
        names={names}
        holders={holders}
        chosenId={tableId}
        onChoose={choose}
        onOpen={onOpen}
      />
    );
  } else if (filtered.length === 0) {
    picture = (
      <Text size="sm">
        {t("tables.filter.none")}{" "}
        <Anchor component="button" type="button" size="sm" underline="always" onClick={address.showAll}>
          {t("tables.filter.all")}
        </Anchor>
      </Text>
    );
  } else {
    picture = (
      <TableUseMatrix
        groups={filtered}
        columns={read.columns}
        used={used}
        names={names}
        holders={holders}
        chosenId={tableId}
        packageId={packageId}
        onChoose={choose}
        onPickPackage={(id) => address.filterPackage(id === packageId ? undefined : id)}
        onOpen={onOpen}
      />
    );
  }

  return (
    <Stack gap="sm">
      {notes.length > 0 && (
        <Alert color="gray" variant="light">
          {notes.join(" ")}
        </Alert>
      )}
      <TableFindings
        findings={findings}
        names={names}
        holders={holders}
        tests={tests}
        onChoose={choose}
        onOpen={onOpen}
      />
      <VisuallyHidden role="status">
        {chosen ? t("tables.panel.chosen", { name: revealHidden(chosen.name) }) : ""}
      </VisuallyHidden>
      <Flex direction={{ base: "column", lg: "row" }} align={{ base: "stretch", lg: "flex-start" }} gap="md">
        <Paper component="section" withBorder radius="md" p="sm" flex="1 1 auto" miw={0} aria-labelledby="tables-picture">
          <Stack gap="xs">
            <Title order={3} size="h5" id="tables-picture">
              {t(WORDS[view].title)}
            </Title>
            <Text size="sm" c="dimmed">
              {t(WORDS[view].about)}
            </Text>
            <TablesLegend view={view} />
            {view === "use" && packageId !== undefined && (
              <Text size="sm">
                <Trans
                  i18nKey="tables.filter.package"
                  components={{
                    name: <PackageName named={names.get(packageId)!} form="short" leadsTo={{ id: packageId, onOpen }} />,
                  }}
                />{" "}
                <Anchor component="button" type="button" size="sm" underline="always" onClick={() => address.filterPackage(undefined)}>
                  {t("tables.filter.all")}
                </Anchor>
              </Text>
            )}
            {picture}
          </Stack>
        </Paper>
        <Box component="aside" className={classes.aside} aria-label={t("tables.panel.label")}>
          <Paper withBorder radius="md" p="sm">
            <TableUsePanel
              revisionId={revisionId}
              tableId={tableId}
              data={data}
              tests={tests}
              holders={holders}
              onOpen={onOpen}
            />
          </Paper>
        </Box>
      </Flex>
      <TablesList
        groups={filtered}
        used={used}
        relations={data.relations}
        names={names}
        holders={holders}
        onChoose={choose}
        onOpen={onOpen}
      />
    </Stack>
  );
}

/** The tables of one revision: what to look at and what to count, and the answer drawn. */
export default function RepositoryTablesView({
  revision,
}: {
  revision: NonNullable<RepositoryResponse["currentRevision"]>;
}) {
  const { t } = useTranslation();
  const address = useTablesAddress(revision.id);
  const [tests, setTests] = useStoredState("tables.tests", false, isBoolean);
  const selection = useElementSelection(revision.id);
  const { elementKinds, error: kindsError } = useKinds();
  const facts = useRevision(revision.id);
  // The plugins say which of their kinds are tables; a revision made without all of them has none to show.
  const plugins = useMemo(
    () => elementKinds && [...new Set(elementKinds.filter((kind) => kind.table).map((kind) => kind.plugin))],
    [elementKinds],
  );
  const indexed =
    plugins && facts.data?.components.some((one) => plugins.some((plugin) => one.component === `plugin.${plugin}`));

  const tables = useQuery({
    queryKey: ["revisions", revision.id, "tables", tests],
    // The answer says what it counted: while another is loading, the words must be those of the one on screen.
    queryFn: async () => ({ answer: await getTables(revision.id, tests), counted: tests }),
    enabled: indexed === true,
    // The picture stays while it is counted again, never across revisions.
    placeholderData: (previous, query) => (query?.queryKey[1] === revision.id ? previous : undefined),
  });
  useRevisionGone(facts.error);
  useRevisionGone(tables.error);
  const { isPlaceholderData: stale } = tables;
  const data = tables.data?.answer;
  const counted = tables.data?.counted ?? tests;
  const failure = facts.error ?? kindsError ?? tables.error;

  const body = () => {
    if (indexed === false) {
      return (
        <Alert color="gray" variant="light">
          {t("tables.notIndexed")}
        </Alert>
      );
    }
    // Until an answer says there is no table, the choices stand; "Count tests too" stays even then, and after a failure,
    // since it is kept on the device and would else be out of reach.
    const some = data?.totalTables !== 0;
    let answer: ReactNode = failure ? null : <LoadingBlock mih={200} />;
    if (data && plugins) {
      answer =
        data.totalTables === 0 ? (
          <NoTables plugins={plugins} tests={counted} />
        ) : (
          <Box opacity={stale ? STALE_OPACITY : undefined}>
            <Answer
              data={data}
              revisionId={revision.id}
              address={address}
              tests={counted}
              unread={facts.data?.files.withoutReferences ?? 0}
              onOpen={selection.open}
            />
          </Box>
        );
    }
    return (
      <Stack gap="sm">
        <Group gap="8px 24px">
          {some && (
            <SegmentedControl
              size="xs"
              aria-label={t("tables.view.label")}
              value={address.view}
              onChange={(next) => address.look(next as TablesView)}
              data={[
                { value: "use", label: t("tables.view.use") },
                { value: "relations", label: t("tables.view.relations") },
              ]}
            />
          )}
          {some && address.view === "use" && (
            <Switch
              size="xs"
              label={t("tables.outside")}
              checked={address.outside}
              onChange={(event) => address.filterOutside(event.currentTarget.checked)}
            />
          )}
          <Switch size="xs" label={t("tables.tests")} checked={tests} onChange={(event) => setTests(event.currentTarget.checked)} />
        </Group>
        {answer}
      </Stack>
    );
  };

  return (
    <Stack gap="sm">
      {address.dropped && (
        <Alert variant="light" color="gray" withCloseButton onClose={address.dismissNotice}>
          {t("tables.notice")}
        </Alert>
      )}
      {failure && (
        <Alert color="red" variant="light">
          {loadErrorMessage(failure, t)}
        </Alert>
      )}
      {body()}
      <ElementPanel revisionId={revision.id} selection={selection} />
    </Stack>
  );
}
