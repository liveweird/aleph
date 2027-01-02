import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, Anchor, Box, Flex, Group, Paper, SegmentedControl, Stack, Switch, Text, Title, VisuallyHidden } from "@mantine/core";
import { IconRoute } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getEndpoints, type Endpoints } from "../api/endpoints";
import type { RepositoryResponse } from "../api/repositories";
import { useElementSelection } from "../hooks/useElementSelection";
import { useEndpointsAddress, type EndpointsView } from "../hooks/useEndpointsAddress";
import { useKinds } from "../hooks/useKinds";
import { useOpenedRows } from "../hooks/useOpenedRows";
import { useRevision } from "../hooks/useRevision";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { isBoolean, useStoredState } from "../hooks/useStoredState";
import {
  alongside,
  columnsOfMethods,
  filterEndpoints,
  findingsOf,
  isGrouped,
  leadsByEndpoint,
  moduleTrees,
} from "../utils/endpoints";
import { formatCount } from "../utils/format";
import { revealHidden } from "../utils/hiddenText";
import { loadErrorMessage } from "../utils/saveError";
import { holdersOf } from "../utils/tables";
import ClearableTextInput from "./ClearableTextInput";
import ElementPanel from "./ElementPanel";
import EmptyState from "./EmptyState";
import EndpointFindings from "./EndpointFindings";
import EndpointPanel from "./EndpointPanel";
import EndpointPathTree from "./EndpointPathTree";
import classes from "./Endpoints.module.css";
import EndpointsByTable from "./EndpointsByTable";
import EndpointsLegend from "./EndpointsLegend";
import EndpointsList from "./EndpointsList";
import { STALE_OPACITY } from "./GraphPicture";
import LoadingBlock from "./LoadingBlock";
import NoTables from "./NoTables";

type Address = ReturnType<typeof useEndpointsAddress>;

/** One answer: what stands out, the picture with the panel of what is chosen in it beside it, and the table. */
function Answer({
  repositoryId,
  revisionId,
  data,
  address,
  tests,
  unread,
  plugins,
  onOpen,
}: {
  repositoryId: number;
  revisionId: number;
  data: Endpoints;
  address: Address;
  tests: boolean;
  /** The files of the revision whose references were not read: their calls are missing. */
  unread: number;
  /** Those that find tables. */
  plugins: string[];
  onOpen: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const { view, q, writeOnly, endpointId, tableId, choose, chooseTable } = address;
  const [revealed, setRevealed] = useState(0);
  const read = useMemo(() => {
    const leads = leadsByEndpoint(data.leads);
    return {
      leads,
      tables: new Map(data.tables.map((table) => [table.id, table])),
      holders: holdersOf(data.tables),
      modules: new Map(data.modules.map((module) => [module.id, module.name])),
      grouped: isGrouped(data.endpoints),
      columns: columnsOfMethods(data.endpoints),
      findings: findingsOf(data, leads),
    };
  }, [data]);
  const { leads, grouped, findings } = read;
  const filtered = q !== "" || writeOnly;
  const listed = useMemo(() => filterEndpoints(data.endpoints, leads, { q, writeOnly }), [data, leads, q, writeOnly]);
  const whole = useMemo(() => moduleTrees(data.endpoints, data.modules, grouped), [data, grouped]);
  const trees = useMemo(
    () => (filtered ? moduleTrees(listed, data.modules, grouped) : whole),
    [filtered, listed, data.modules, grouped, whole],
  );
  // By the tree of all endpoints: what is opened for one is then open whatever is filtered, now or later.
  const opened = useOpenedRows(whole, endpointId, revealed);
  const chosen = data.endpoints.find((one) => one.id === endpointId);
  const panel = useMemo(() => (chosen ? alongside(data.endpoints, chosen) : []), [data, chosen]);
  const shownView = useRef(view);
  useEffect(() => {
    if (shownView.current === view) return;
    shownView.current = view;
    // What was pressed went with the other picture, and the focus with it: on to the chosen mark, or to the heading.
    if (document.activeElement !== document.body) return;
    const heading = document.getElementById(view === "paths" ? "endpoints-picture" : "endpoints-tables");
    const mark = heading?.closest("section")?.querySelector<HTMLElement>('[aria-pressed="true"]');
    (mark ?? heading)?.focus();
  }, [view]);
  const reveal = (id: number) => {
    setRevealed((times) => times + 1);
    choose(id, !listed.some((one) => one.id === id));
  };

  const endpointsCut = data.totalEndpoints > data.endpoints.length;
  const notes = [
    endpointsCut && t("endpoints.truncated", { shown: count(data.endpoints.length), total: count(data.totalEndpoints) }),
    // The answer says only that something was left out; with every endpoint listed it is tables.
    data.truncated && !endpointsCut && t("endpoints.tablesCut", { shown: count(data.tables.length) }),
    unread > 0 && t("indexing.overview.dependenciesMissing", { value: count(unread) }),
  ].filter((note): note is string => typeof note === "string");

  return (
    <Stack gap="sm">
      {notes.length > 0 && (
        <Alert color="gray" variant="light">
          {notes.join(" ")}
        </Alert>
      )}
      <EndpointFindings
        findings={findings}
        holders={read.holders}
        tests={tests}
        writeOnly={writeOnly}
        onWrites={(only) => (only ? address.onlyWrites() : address.filterWrites(false))}
        onReveal={reveal}
        onTable={chooseTable}
      />
      {view === "paths" && (
        <>
          <VisuallyHidden role="status">
            {chosen ? t("endpoints.panel.chosen", { name: revealHidden(`${chosen.method} ${chosen.path}`) }) : ""}
          </VisuallyHidden>
          <Flex direction={{ base: "column", lg: "row" }} align={{ base: "stretch", lg: "flex-start" }} gap="md">
            <Paper component="section" withBorder radius="md" p="sm" flex="1 1 24rem" miw={0} aria-labelledby="endpoints-picture">
              <Stack gap="xs">
                <Title order={3} size="h5" id="endpoints-picture" tabIndex={-1}>
                  {t("endpoints.picture.title")}
                </Title>
                <Text size="sm" c="dimmed">
                  {t("endpoints.picture.about")}
                  {!findings.noTables && ` ${t("endpoints.picture.marks")}`}
                </Text>
                <EndpointsLegend tables={!findings.noTables} notFollowed={findings.notFollowed > 0} cut={findings.cut > 0} />
                {listed.length === 0 ? (
                  <Text size="sm">
                    {t("endpoints.filter.none")}{" "}
                    <Anchor component="button" type="button" size="sm" underline="always" onClick={address.showAll}>
                      {t("endpoints.filter.clear")}
                    </Anchor>
                  </Text>
                ) : (
                  <EndpointPathTree
                    trees={trees}
                    grouped={grouped}
                    columns={read.columns}
                    leads={leads}
                    total={listed.length}
                    filtered={filtered}
                    tableless={findings.noTables}
                    chosen={endpointId}
                    opened={opened}
                    onChoose={choose}
                    onOpen={onOpen}
                  />
                )}
              </Stack>
            </Paper>
            <Box component="aside" className={classes.aside} aria-label={t("endpoints.panel.label")}>
              <Paper withBorder radius="md" p="sm">
                <EndpointPanel
                  revisionId={revisionId}
                  endpoints={panel}
                  chosen={endpointId}
                  leads={leads}
                  tables={read.tables}
                  holders={read.holders}
                  modules={read.modules}
                  grouped={grouped}
                  onChoose={choose}
                  onOpen={onOpen}
                  onTable={chooseTable}
                />
              </Paper>
            </Box>
          </Flex>
        </>
      )}
      {view === "tables" &&
        (data.tables.length === 0 ? (
          <NoTables plugins={plugins} tests={tests} />
        ) : (
          <EndpointsByTable
            repositoryId={repositoryId}
            revisionId={revisionId}
            listed={listed}
            total={data.endpoints.length}
            filtered={filtered}
            // A filter or a cut list leaves endpoints out, of which nothing can be said.
            looked={filtered || endpointsCut ? "counted" : tests ? "all" : "outsideTests"}
            leads={leads}
            tables={data.tables}
            holders={read.holders}
            modules={read.modules}
            grouped={grouped}
            tableId={tableId}
            onChooseTable={chooseTable}
            onPickPart={address.pickPart}
            onChooseEndpoint={reveal}
            onShowAll={address.showAll}
            onOpen={onOpen}
          />
        ))}
      {/* With no table to draw by, there are no facts by table to repeat. */}
      {(view === "paths" || data.tables.length > 0) && (
        <EndpointsList
          endpoints={listed}
          leads={leads}
          tables={read.tables}
          holders={read.holders}
          modules={read.modules}
          grouped={grouped}
          onChoose={reveal}
          onTable={chooseTable}
          onOpen={onOpen}
        />
      )}
    </Stack>
  );
}

/** The endpoints of one revision: what to look at and what to count, and the answer drawn. */
export default function RepositoryEndpointsView({
  repositoryId,
  revision,
}: {
  repositoryId: number;
  revision: NonNullable<RepositoryResponse["currentRevision"]>;
}) {
  const { t } = useTranslation();
  const address = useEndpointsAddress(revision.id);
  const [tests, setTests] = useStoredState("endpoints.tests", false, isBoolean);
  const selection = useElementSelection(revision.id);
  const { elementKinds, error: kindsError } = useKinds();
  const facts = useRevision(revision.id);

  const endpoints = useQuery({
    queryKey: ["revisions", revision.id, "endpoints", tests],
    // The answer says what it counted: while another is loading, the words must be those of the one on screen.
    queryFn: async () => ({ answer: await getEndpoints(revision.id, tests), counted: tests }),
    // The picture stays while it is counted again, never across revisions.
    placeholderData: (previous, query) => (query?.queryKey[1] === revision.id ? previous : undefined),
  });
  useRevisionGone(facts.error);
  useRevisionGone(endpoints.error);
  const { isPlaceholderData: stale } = endpoints;
  const data = endpoints.data?.answer;
  const counted = endpoints.data?.counted ?? tests;
  const failure = facts.error ?? kindsError ?? endpoints.error;

  const drawn = (): ReactNode => {
    if (!data || !elementKinds) return failure ? null : <LoadingBlock mih={200} />;
    if (data.totalEndpoints === 0 && data.waysKnown) {
      // The plugins say which of their kinds are endpoints.
      const plugins = [...new Set(elementKinds.filter((kind) => kind.endpoint).map((kind) => kind.plugin))];
      const sentences = [
        t("endpoints.empty.none"),
        t("endpoints.empty.plugins", { list: plugins.join(", ") }),
        t("endpoints.empty.frameworks"),
        ...(counted ? [] : [t("endpoints.empty.tests")]),
      ];
      return <EmptyState icon={IconRoute} label={sentences.join(" ")} />;
    }
    if (!data.waysKnown) {
      return (
        <Alert color="gray" variant="light">
          {t("endpoints.notFollowed")}
        </Alert>
      );
    }
    const tablePlugins = [...new Set(elementKinds.filter((kind) => kind.table).map((kind) => kind.plugin))];
    return (
      <Box opacity={stale ? STALE_OPACITY : undefined}>
        <Answer
          repositoryId={repositoryId}
          revisionId={revision.id}
          plugins={tablePlugins}
          data={data}
          address={address}
          tests={counted}
          unread={facts.data?.files.withoutReferences ?? 0}
          onOpen={selection.open}
        />
      </Box>
    );
  };

  const pictured = data?.waysKnown === true && data.totalEndpoints > 0;
  // The filters are of a picture, so they stand where one is: by table there is none without a table.
  const filterable = pictured && (address.view === "paths" || data.tables.length > 0);
  return (
    <Stack gap="sm">
      {address.dropped && (
        <Alert variant="light" color="gray" withCloseButton onClose={address.dismissNotice}>
          {t("endpoints.notice")}
        </Alert>
      )}
      {failure && (
        <Alert color="red" variant="light">
          {loadErrorMessage(failure, t)}
        </Alert>
      )}
      <Group gap="8px 24px" align="flex-end">
        {pictured && (
          <SegmentedControl
            size="xs"
            // Level with the middle of the field beside it, which is taller.
            mb={4}
            aria-label={t("endpoints.view.label")}
            value={address.view}
            onChange={(value) => address.showView(value as EndpointsView)}
            data={[
              { value: "paths", label: t("endpoints.view.paths") },
              { value: "tables", label: t("endpoints.view.tables") },
            ]}
          />
        )}
        {filterable && (
          <ClearableTextInput
            label={t("endpoints.filter.path")}
            clearLabel={t("endpoints.filter.clearPath")}
            value={address.typed}
            onChange={address.search}
          />
        )}
        {filterable && data.tables.length > 0 && (
          <Switch
            size="xs"
            label={t("endpoints.filter.writes")}
            checked={address.writeOnly}
            onChange={(event) => address.filterWrites(event.currentTarget.checked)}
          />
        )}
        {/* Kept on the device, so it stays when there is nothing to draw, or it would be out of reach. */}
        <Switch size="xs" label={t("endpoints.tests")} checked={tests} onChange={(event) => setTests(event.currentTarget.checked)} />
      </Group>
      {drawn()}
      <ElementPanel revisionId={revision.id} selection={selection} />
    </Stack>
  );
}
