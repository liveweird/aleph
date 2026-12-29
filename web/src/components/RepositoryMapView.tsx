import { useEffect, useMemo, useState } from "react";
import { Alert, Anchor, Box, Flex, Group, Paper, SegmentedControl, Stack, Switch, Text, Title, useMatches } from "@mantine/core";
import { IconMap2 } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import { getCodeMap, type MapFile } from "../api/codeMap";
import { getElement } from "../api/graph";
import { ApiError } from "../api/http";
import type { RepositoryResponse } from "../api/repositories";
import { useElementSelection } from "../hooks/useElementSelection";
import { useFocusAfterMove } from "../hooks/useFocusAfterMove";
import { useMapAddress } from "../hooks/useMapAddress";
import { useMapNumber } from "../hooks/useMapNumber";
import { usePeriod } from "../hooks/usePeriod";
import { useRevision } from "../hooks/useRevision";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { isBoolean, useStoredState } from "../hooks/useStoredState";
import { formatCount } from "../utils/format";
import { MAP_MEASURE_STYLES, MAP_MEASURES, mapMeasureWords, type MapMeasure } from "../utils/mapMeasures";
import { missingMeasureLabel } from "../utils/measures";
import { loadErrorMessage } from "../utils/saveError";
import CodeMap from "./CodeMap";
import CodeMapLegend from "./CodeMapLegend";
import ElementLink from "./ElementLink";
import ElementPanel from "./ElementPanel";
import EmptyState from "./EmptyState";
import LoadingBlock from "./LoadingBlock";
import ScopeBreadcrumbs from "./ScopeBreadcrumbs";
import classes from "./CodeMap.module.css";

/** How many files are listed beside the map, and how many of these carry their number on it. */
const LISTED = 10;
const NUMBERED = 8;

/** The files that lead in the chosen measure, each with a bar beside the first one's. */
function Strongest({
  files,
  measure,
  measured,
  inPeriod,
  listTo,
  onPoint,
  onOpen,
}: {
  files: MapFile[];
  measure: MapMeasure;
  /** False where no file drawn has the measure, which is not that it is 0 for all of them. */
  measured: boolean;
  inPeriod: boolean;
  listTo: string;
  onPoint: (id: number | undefined) => void;
  onOpen: (id: number) => void;
}) {
  const { t } = useTranslation();
  const number = useMapNumber(measure, inPeriod);
  const { of } = MAP_MEASURE_STYLES[measure];
  const most = files.length > 0 ? of(files[0])! : 1;
  return (
    <Paper component="section" withBorder radius="md" p="sm" w={{ base: "100%", md: 300 }} aria-labelledby="map-strongest">
      <Stack gap="xs">
        <Title order={3} size="h6" id="map-strongest">
          {t("codeMap.strongest")}
        </Title>
        {files.length === 0 && <Text size="sm">{t(measured ? "codeMap.noneStrong" : "measures.notMeasured")}</Text>}
        <Stack component="ol" gap={6} p={0} m={0} style={{ listStyle: "none" }}>
          {files.map((file) => (
            // The pointer and the focus of the link inside show the file's tile on the map.
            <li
              key={file.id}
              onMouseEnter={() => onPoint(file.id)}
              onMouseLeave={() => onPoint(undefined)}
              onFocus={() => onPoint(file.id)}
              onBlur={() => onPoint(undefined)}
            >
              <ElementLink element={file} onOpen={onOpen} variant="row" fw={400}>
                {(name) => (
                  <>
                    <Group justify="space-between" gap="xs" wrap="nowrap">
                      <Text component="span" size="sm" style={{ overflowWrap: "anywhere" }}>
                        {name}
                      </Text>
                      <Text component="span" size="sm" style={{ fontVariantNumeric: "tabular-nums" }}>
                        {number(file)}
                      </Text>
                    </Group>
                    <div className={classes.bar} style={{ width: `${(100 * of(file)!) / most}%` }} />
                  </>
                )}
              </ElementLink>
            </li>
          ))}
        </Stack>
        <Anchor component={RouterLink} to={listTo} size="sm" underline="always">
          {t("codeMap.whole")}
        </Anchor>
      </Stack>
    </Paper>
  );
}

/** The code map of one revision: where it stands, what it is coloured by, the picture, its legend and the strongest. */
export default function RepositoryMapView({
  repositoryId,
  revision,
}: {
  repositoryId: number;
  revision: NonNullable<RepositoryResponse["currentRevision"]>;
}) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const { scopeId, measure, notice, dismissNotice, show, colour, lose } = useMapAddress(revision.id);
  const { trailRef, moveTo } = useFocusAfterMove(scopeId);
  const [tests, setTests] = useStoredState("map.tests", false, isBoolean);
  const [pointed, setPointed] = useState<number>();
  const selection = useElementSelection(revision.id);
  const facts = useRevision(revision.id);
  const { period, query, key, keep } = usePeriod();
  // On a phone the four names do not fit beside each other.
  const lying = useMatches({ base: false, sm: true });
  const goTo = (to: number | undefined) => {
    moveTo(to);
    show(to);
  };

  const scope = useQuery({
    queryKey: ["revisions", revision.id, "elements", scopeId],
    queryFn: () => getElement(revision.id, scopeId!),
    enabled: scopeId !== undefined,
  });
  const unknownScope = scope.error instanceof ApiError && scope.error.status === 404;
  useEffect(() => {
    if (unknownScope) lose();
  }, [unknownScope, lose]);

  const { data, error } = useQuery({
    queryKey: ["revisions", revision.id, "code-map", scopeId, tests, ...key],
    queryFn: () => getCodeMap(revision.id, { scopeId, ...(tests ? {} : { test: false }), ...query }),
    enabled: !unknownScope,
  });
  useRevisionGone(error);

  // As the files on screen were counted, else as they are asked for.
  const inPeriod = data ? data.period !== undefined : period !== undefined;

  const strongest = useMemo(() => {
    const { of } = MAP_MEASURE_STYLES[measure];
    return (data?.files ?? [])
      .filter((file) => (of(file) ?? 0) > 0)
      .sort((a, b) => of(b)! - of(a)! || a.id - b.id)
      .slice(0, LISTED);
  }, [data, measure]);
  const numbered = useMemo(() => new Set(strongest.slice(0, NUMBERED).map((file) => file.id)), [strongest]);

  const reason = facts.data && missingMeasureLabel(measure, facts.data);
  const missing = reason && t(reason);

  const path = scopeId !== undefined && scope.data ? [...scope.data.ancestors, scope.data] : [];
  const picture = () => {
    if (error && !data) {
      return (
        <Alert color="red" variant="light">
          {loadErrorMessage(error, t)}
        </Alert>
      );
    }
    if (!data) return <LoadingBlock mih={200} />;
    if (data.files.length === 0) return <EmptyState icon={IconMap2} label={t("codeMap.empty")} />;
    return (
      <Flex direction={{ base: "column", md: "row" }} align={{ base: "stretch", md: "flex-start" }} gap="md" flex={1}>
        <Stack gap="xs" flex={1} miw={0} style={{ alignSelf: "stretch" }}>
          <CodeMap
            // Another place starts at its own first file.
            key={`${scopeId} ${tests}`}
            map={data}
            measure={measure}
            strongest={numbered}
            marked={pointed ?? selection.elementId ?? undefined}
            onOpen={selection.open}
            onEnter={goTo}
          />
          <CodeMapLegend files={data.files} measure={measure} inPeriod={inPeriod} />
          <Text size="xs" c="dimmed">
            {t(mapMeasureWords(measure, inPeriod).meaning)} {t("codeMap.area", { count: NUMBERED })}
          </Text>
        </Stack>
        <Strongest
          files={strongest}
          measure={measure}
          measured={data.files.some((file) => MAP_MEASURE_STYLES[measure].of(file) !== undefined)}
          inPeriod={inPeriod}
          listTo={keep(`/repositories/${repositoryId}/elements?files=${MAP_MEASURE_STYLES[measure].field}`)}
          onPoint={setPointed}
          onOpen={selection.open}
        />
      </Flex>
    );
  };

  return (
    <Stack gap="xs" flex={1}>
      {notice && (
        <Alert variant="light" color="gray" withCloseButton onClose={dismissNotice}>
          {t(notice === "revision" ? "codeMap.notice.revision" : "codeMap.notice.element")}
        </Alert>
      )}
      <Group gap="sm">
        <Text size="xs" fw={500} c="dimmed" id="map-colour">
          {t("codeMap.colour")}
        </Text>
        <SegmentedControl
          size="xs"
          orientation={lying ? "horizontal" : "vertical"}
          aria-labelledby="map-colour"
          value={measure}
          onChange={(next) => colour(next as MapMeasure)}
          data={MAP_MEASURES.map((value) => ({ value, label: t(mapMeasureWords(value, inPeriod).label) }))}
        />
        <Switch size="xs" label={t("codeMap.test")} checked={tests} onChange={(event) => setTests(event.currentTarget.checked)} />
      </Group>
      <Group gap="xs 16px" justify="space-between">
        <Box miw={0} ref={trailRef}>
          <ScopeBreadcrumbs scoped={scopeId !== undefined} path={path} onOpen={(crumb) => goTo(crumb?.id)} />
        </Box>
        {data && (
          <Text size="xs" c="dimmed">
            {t("codeMap.total", { count: data.totalFiles, value: count(data.totalFiles) })},{" "}
            {t("codeMap.lines", { count: data.totalLines, value: count(data.totalLines) })}.
            {!tests && ` ${t("codeMap.testOff")}`}
          </Text>
        )}
      </Group>
      {missing && (
        <Alert color="gray" variant="light">
          {missing}
        </Alert>
      )}
      {data?.period?.commits === 0 && (
        <Alert color="gray" variant="light">
          {t("period.none")}
        </Alert>
      )}
      {data?.truncated && (
        <Alert color="gray" variant="light">
          {t("codeMap.truncated", { shown: count(data.files.length), total: count(data.totalFiles) })}
        </Alert>
      )}
      {picture()}
      <ElementPanel revisionId={revision.id} selection={selection} />
    </Stack>
  );
}
