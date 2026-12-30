import { Alert, Anchor, Paper, Select, Stack, Text, Title } from "@mantine/core";
import { IconTopologyStar3 } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { getElementReach, type ElementReach } from "../api/codeMap";
import { listElementCommits, listElements, type ElementChanges } from "../api/elements";
import { getElement } from "../api/graph";
import type { RepositoryResponse } from "../api/repositories";
import { useElementSelection } from "../hooks/useElementSelection";
import { usePeriod } from "../hooks/usePeriod";
import { useRevision } from "../hooks/useRevision";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { formatCount, formatDecimal } from "../utils/format";
import { revealHidden } from "../utils/hiddenText";
import { missingMeasureLabel } from "../utils/measures";
import { loadErrorMessage } from "../utils/saveError";
import CommitList from "./CommitList";
import ElementLink from "./ElementLink";
import ElementPanel from "./ElementPanel";
import EmptyState from "./EmptyState";
import Facts from "./Facts";
import LoadingBlock from "./LoadingBlock";
import ReachPicture from "./ReachPicture";
import SourcePlace from "./SourcePlace";
import WholeHistoryButton from "./WholeHistoryButton";
import WholeHistoryNote from "./WholeHistoryNote";

/** How many files are offered: the most that one page of the list holds. */
const OFFERED = 100;

/** What is asked of a file here, which a row of a list and an element's own answer both have. */
interface ReachingFile {
  id: number;
  name: string;
  /** Of a file, its path. */
  qualifiedName: string;
  measures?: { changes?: ElementChanges };
}
const reaches = (file: ReachingFile) => (file.measures?.changes?.reaching ?? 0) > 0;

/** What the picture shows, in numbers: how often the file changed, how far that went, and what carries most of it. */
function Summary({
  file,
  reach,
  onOpen,
}: {
  file: ReachingFile;
  reach: ElementReach;
  onOpen: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const { period } = usePeriod();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const changes = file.measures!.changes!;
  const files = new Map<number, number>();
  for (const link of reach.links) files.set(link.memberId, (files.get(link.memberId) ?? 0) + 1);
  const leads = [...reach.members].sort((a, b) => files.get(b.id)! - files.get(a.id)! || a.id - b.id).at(0);
  return (
    <Facts
      cols={{ base: 2, md: 4 }}
      items={[
        { label: t("reach.facts.changes"), value: count(changes.total) },
        {
          label: t("reach.facts.reaching"),
          value: count(changes.reaching ?? 0),
          hint: period
            ? undefined
            : t("reach.facts.reachingHint", { value: formatDecimal(changes.recentReaching ?? 0, i18n.resolvedLanguage) }),
        },
        { label: t("reach.facts.files"), value: count(reach.totalFiles) },
        {
          label: t("reach.facts.leads"),
          value: leads ? <ElementLink element={leads} onOpen={onOpen} inherit /> : "—",
          hint: leads && t("reach.facts.leadsHint", { files: count(files.get(leads.id)!), total: count(reach.totalFiles) }),
        },
      ]}
    />
  );
}

interface FileReachProps {
  file: ReachingFile;
  revisionId: number;
  /** Absent while it is read, and where it could not be. */
  reach: ElementReach | undefined;
  error: Error | null;
  /** The period that is counted has no commit. */
  emptyPeriod: boolean;
}

/** What is known of one file's reach: the picture and what goes with it, once it was read. */
function Reached({
  file,
  reach,
  error,
  revisionId,
  emptyPeriod,
  onOpen,
}: FileReachProps & { onOpen: (elementId: number) => void }) {
  const { t, i18n } = useTranslation();
  const { period, query, key } = usePeriod();
  if (error) {
    return (
      <Alert color="red" variant="light">
        {loadErrorMessage(error, t)}
      </Alert>
    );
  }
  if (!reach) return <LoadingBlock mih={200} />;
  // Only a file that the address names is here without having reached: its picture counts the whole history.
  const quiet = period !== undefined && !reaches(file);
  const nothing = emptyPeriod ? "period.none" : "period.noneReached";
  // Nothing in the whole history either, so there is no picture to keep.
  if (quiet && reach.totalFiles === 0) return <NoneFound words={t(nothing)} back={emptyPeriod} />;
  return (
    <>
      {quiet && (
        <Text size="sm">
          {t(nothing)} {emptyPeriod && <WholeHistoryButton />}
        </Text>
      )}
      <Summary file={file} reach={reach} onOpen={onOpen} />
      {reach.truncated && (
        <Text size="sm">
          {t("reach.truncated", {
            shown: formatCount(reach.files.length, i18n.resolvedLanguage),
            total: formatCount(reach.totalFiles, i18n.resolvedLanguage),
          })}
        </Text>
      )}
      <WholeHistoryNote words="period.wholeReach" />
      <Paper withBorder radius="md" p="sm">
        <ReachPicture name={file.name} path={file.qualifiedName} reach={reach} onOpen={onOpen} />
      </Paper>
      {!quiet && (
        <>
          <Title order={3} size="h5">
            {t("reach.commits")}
          </Title>
          <CommitList
            label={t("reach.commits")}
            queryKey={["element-commits", revisionId, file.id, "reaching", ...key]}
            load={(page, pageSize) => listElementCommits(revisionId, file.id, { page, pageSize, reaching: true, ...query })}
            onOpenElement={onOpen}
          />
        </>
      )}
    </>
  );
}

/** Why there is no picture, with the way back where the period itself holds nothing. */
function NoneFound({ words, back }: { words: string; back: boolean }) {
  return (
    <Stack align="center" gap={0} pb="md">
      <EmptyState icon={IconTopologyStar3} label={words} />
      {back && <WholeHistoryButton />}
    </Stack>
  );
}

/**
 * One file: where it is, which is known before its reach is, and what was reached. Another file is another one of these,
 * so an open panel ends with it.
 */
function FileReach(props: FileReachProps) {
  const { file, revisionId } = props;
  const selection = useElementSelection(revisionId);
  return (
    <>
      <Text size="xs" c="dimmed">
        <SourcePlace path={file.qualifiedName} elementId={file.id} onOpen={selection.open} />
      </Text>
      <Reached {...props} onOpen={selection.open} />
      <ElementPanel revisionId={revisionId} selection={selection} />
    </>
  );
}

/** What the changes of one file reached: the picture, its numbers, and the commits behind it. */
export default function RepositoryReachView({
  repositoryId,
  revision,
}: {
  repositoryId: number;
  revision: NonNullable<RepositoryResponse["currentRevision"]>;
}) {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const facts = useRevision(revision.id);
  const { period, query, key, keep } = usePeriod();
  // An id belongs to one revision: of another one's address only the page is kept.
  const outdated = params.has("file") && params.get("revision") !== String(revision.id);
  const asked = outdated ? null : params.get("file");

  const list = useQuery({
    queryKey: ["elements", revision.id, "reaching", ...key],
    queryFn: () =>
      listElements(revision.id, {
        page: 1,
        pageSize: OFFERED,
        sort: "-recentReaching",
        category: ["FILE"],
        test: false,
        ...query,
      }),
  });
  const listed: ReachingFile[] = (list.data?.items ?? []).filter(reaches);
  // A test, or one past those that are offered, comes from a link and is asked for by itself.
  const elsewhere = asked !== null && list.data !== undefined && !listed.some((one) => String(one.id) === asked);
  const single = useQuery({
    queryKey: ["revisions", revision.id, "elements", Number(asked), ...key],
    queryFn: () => getElement(revision.id, Number(asked), query),
    enabled: elsewhere,
  });
  // The picture counts the whole history, so a period that the named file reached nothing in does not take it away.
  const kept = (one: ReachingFile) => (period ? one.measures?.changes?.reaching !== undefined : reaches(one));
  const files = single.data && elsewhere && kept(single.data) ? [...listed, single.data] : listed;
  const emptyPeriod = list.data?.period?.commits === 0;
  const file = asked === null ? files.at(0) : files.find((one) => String(one.id) === asked);
  const reach = useQuery({
    queryKey: ["revisions", revision.id, "reach", file?.id],
    queryFn: () => getElementReach(revision.id, file!.id),
    enabled: file !== undefined,
  });
  const listError = list.error ?? (elsewhere ? single.error : null);
  useRevisionGone(listError ?? reach.error);
  // Without the facts nobody knows whether none was found or none was counted.
  const unknown = listError ?? (file ? null : facts.error);

  const whyNone = () => {
    const missing = facts.data && missingMeasureLabel("recentReaching", facts.data);
    if (missing) return missing;
    if (asked === null) {
      if (!period) return "reach.noFile";
      return emptyPeriod ? "period.none" : "period.noFile";
    }
    return single.data?.measures?.changes?.reaching === undefined ? "measures.notMeasured" : "reach.none";
  };
  // Among the files that were read for it; what is in the others is not known.
  const unread = facts.data?.files.withoutReferences ?? 0;
  const noneSaid = (why: ReturnType<typeof whyNone>) => {
    // Only "no file" is among those that were read: a period without a commit has none, whatever was read.
    if ((why !== "reach.noFile" && why !== "period.noFile") || unread === 0) return t(why);
    return `${t(why)} ${t("indexing.overview.dependenciesMissing", { value: formatCount(unread, i18n.resolvedLanguage) })}`;
  };
  const body = () => {
    if (unknown) {
      return (
        <Alert color="red" variant="light">
          {loadErrorMessage(unknown, t)}
        </Alert>
      );
    }
    if (!list.data || (elsewhere && single.isPending)) return <LoadingBlock mih={200} />;
    if (!file) {
      // None is said only where it was counted.
      if (facts.isPending) return <LoadingBlock mih={200} />;
      const why = whyNone();
      return <NoneFound words={noneSaid(why)} back={why === "period.none"} />;
    }
    return (
      <FileReach
        key={file.id}
        file={file}
        revisionId={revision.id}
        reach={reach.data}
        error={reach.error}
        emptyPeriod={emptyPeriod}
      />
    );
  };

  const label = (one: ReachingFile) => {
    const twice = files.some((other) => other !== one && other.name === one.name);
    // In a period nothing fades, so it is a count.
    const written = period ? formatCount : formatDecimal;
    const recent = written(one.measures!.changes!.recentReaching ?? 0, i18n.resolvedLanguage);
    return `${revealHidden(twice ? one.qualifiedName : one.name)} (${recent})`;
  };
  return (
    <Stack gap="md">
      <Anchor component={RouterLink} to={keep(`/repositories/${repositoryId}/map`)} size="sm" underline="always">
        {t("reach.back")}
      </Anchor>
      <Title order={2} size="h4">
        {t("reach.title")}
      </Title>
      {outdated && (
        <Alert color="gray" variant="light">
          {t("reach.outdated")}
        </Alert>
      )}
      {files.length > 0 && (
        <Select
          label={t("reach.file")}
          description={t(period ? "period.fileHint" : "reach.fileHint")}
          maw={520}
          searchable
          allowDeselect={false}
          value={file ? String(file.id) : null}
          onChange={(id) => id !== null && setParams({ revision: String(revision.id), file: id })}
          data={files.map((one) => ({
            value: String(one.id),
            label: label(one),
          }))}
        />
      )}
      {body()}
    </Stack>
  );
}
