import type { ReactNode } from "react";
import { Alert, Anchor, Stack, Text, Title } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import { listElements, type ElementListQuery, type ElementSummary } from "../api/elements";
import type { Revision } from "../api/revisions";
import { useElementSelection } from "../hooks/useElementSelection";
import { usePeriod } from "../hooks/usePeriod";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { ELEMENT_VIEW_NAMES, ELEMENT_VIEWS, shownSort, type ElementViewName } from "../utils/elementViews";
import { formatCount, formatDecimal } from "../utils/format";
import {
  missingChangesLabel,
  missingComplexityLabel,
  missingGroupLabel,
  UNMEASURED_LABELS,
  unmeasured,
  unreadFiles,
} from "../utils/measures";
import { loadErrorMessage } from "../utils/saveError";
import CertainCount from "./CertainCount";
import ElementLink from "./ElementLink";
import ElementPanel from "./ElementPanel";
import Facts from "./Facts";
import NotComputed from "./NotComputed";
import QualifiedName from "./QualifiedName";
import Score from "./Score";
import ScoreSpreadView from "./ScoreSpreadView";

/** What the list is asked for to find the first of a view. */
function firstOf(name: ElementViewName, fan: boolean): ElementListQuery {
  const view = ELEMENT_VIEWS[name];
  const sort = shownSort(view.field, view.dir, { complexity: true, fan, changes: true, reach: true });
  return {
    page: 1,
    pageSize: 1,
    sort: `${sort.dir === "desc" ? "-" : ""}${sort.field}`,
    category: view.categories,
    external: false,
    test: false,
    origin: view.origin || undefined,
  };
}

/** The first element of one question's list, with the number that put it there. */
function TopElement({
  revisionId,
  query,
  number,
  known = () => true,
  leads = () => true,
  counted = false,
  unread = 0,
  onOpen,
}: {
  revisionId: number;
  query: ElementListQuery;
  /** Whether an element has the measure. Those that were not read come last, so the first lacks it where nothing has it. */
  known?: (element: ElementSummary) => boolean;
  /** Whether the first of the list answers the question at all: the first of nothing but zeros does not. */
  leads?: (element: ElementSummary) => boolean;
  /**
   * Whether the question is about the history, and so asked in the period. The others are not: a history too large to
   * count a period would refuse them an answer that it has.
   */
  counted?: boolean;
  /** How many files were left out of the measure, so that none among the others is not none at all. */
  unread?: number;
  number: (element: ElementSummary) => ReactNode;
  onOpen: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const period = usePeriod();
  const { data, isError, error } = useQuery({
    queryKey: ["elements", revisionId, "first", query, ...(counted ? period.key : [])],
    queryFn: () => listElements(revisionId, { ...query, ...(counted && period.query) }),
  });
  useRevisionGone(error);
  if (isError) return <Text size="sm">{loadErrorMessage(error, t)}</Text>;
  if (!data) return "…";
  // A period without a commit comes first: nothing changed in it, whatever was or was not read.
  if (counted && data.period?.commits === 0) return <NotComputed>{t("period.none")}</NotComputed>;
  const element = data.items.at(0);
  const missing = unread > 0 ? ` ${t("indexing.overview.dependenciesMissing", { value: formatCount(unread, i18n.resolvedLanguage) })}` : "";
  if (element && !known(element)) return <NotComputed>{`${t("measures.answer.unmeasured")}${missing}`}</NotComputed>;
  if (!element || !leads(element)) {
    return <NotComputed>{`${t("measures.answer.none")}${missing}`}</NotComputed>;
  }
  return (
    <Stack gap={2} align="flex-start">
      <ElementLink element={element} onOpen={onOpen} />
      <Text size="xs" c="dimmed">
        <QualifiedName element={element} />
      </Text>
      <Text size="sm">{number(element)}</Text>
    </Stack>
  );
}

/** One line per question: the element that leads, and the way to the whole list. */
function Questions({ revision, onOpen }: { revision: Revision; onOpen: (elementId: number) => void }) {
  const { t, i18n } = useTranslation();
  const { period, keep } = usePeriod();
  const fan = revision.measures?.fanCounted === true;
  const unread = revision.files.withoutReferences;

  const fanNumber = (label: string, way: "fanIn" | "fanOut", possible: "possibleFanIn" | "possibleFanOut") =>
    function number(element: ElementSummary) {
      const found = element.measures?.fan;
      if (!found) return t("measures.notMeasured");
      const sure = found[way];
      return (
        <>
          {label}:{" "}
          <CertainCount
            totals={{ exact: sure ?? 0, container: 0, candidate: found[possible] ?? 0 }}
            computed
            followed={sure !== undefined}
          />
        </>
      );
    };
  const fanAnswer = (name: ElementViewName, way: "fanIn" | "fanOut", number: (element: ElementSummary) => ReactNode) => {
    if (!fan) return <NotComputed>{t(missingGroupLabel(revision))}</NotComputed>;
    return (
      <TopElement
        revisionId={revision.id}
        query={firstOf(name, fan)}
        // The first of a list ordered by a number that nothing in it has is not known to lead.
        known={({ measures }) => measures?.fan?.[way] !== undefined}
        unread={unread}
        number={number}
        onOpen={onOpen}
      />
    );
  };

  const answers: Record<ElementViewName, ReactNode> = {
    hardest: revision.measures?.complexity ? (
      <TopElement
        revisionId={revision.id}
        query={firstOf("hardest", true)}
        onOpen={onOpen}
        number={(element) =>
          element.measures?.complexity ? (
            <>
              {t("measures.answer.score")}: <Score score={element.measures.complexity} />
            </>
          ) : (
            t("measures.notMeasured")
          )
        }
      />
    ) : (
      <NotComputed>{t(missingComplexityLabel(revision))}</NotComputed>
    ),
    dependedOn: fanAnswer("dependedOn", "fanIn", fanNumber(t("elements.usedBy"), "fanIn", "possibleFanIn")),
    reaches: fanAnswer("reaches", "fanOut", fanNumber(t("measures.column.uses"), "fanOut", "possibleFanOut")),
    hotspots: revision.measures?.changesCounted ? (
      <TopElement
        revisionId={revision.id}
        query={firstOf("hotspots", fan)}
        counted
        // In a period what did not change comes last, so the first of nothing that changed is nobody's hotspot.
        leads={period ? ({ measures }) => measures?.changes?.total !== 0 : undefined}
        onOpen={onOpen}
        number={({ measures }) =>
          measures?.complexity && measures.changes ? (
            <>
              {t("measures.answer.score")}: <Score score={measures.complexity} />
              <br />
              {t(period ? "period.answerChanges" : "measures.answer.changes", {
                total: formatCount(measures.changes.total, i18n.resolvedLanguage),
                recent: formatDecimal(measures.changes.recent, i18n.resolvedLanguage),
              })}
            </>
          ) : (
            t("measures.notMeasured")
          )
        }
      />
    ) : (
      <NotComputed>{t(missingChangesLabel(revision))}</NotComputed>
    ),
    shared: revision.measures?.reachCounted && fan ? (
      <TopElement
        revisionId={revision.id}
        query={firstOf("shared", fan)}
        counted
        known={({ measures }) => measures?.changes?.reaching !== undefined}
        leads={({ measures }) => measures?.changes?.reaching !== 0}
        unread={unread}
        onOpen={onOpen}
        number={({ measures }) =>
          measures?.changes?.reaching === undefined
            ? t("measures.notMeasured")
            : t(period ? "period.answerReached" : "measures.answer.reached", {
                total: formatCount(measures.changes.reaching, i18n.resolvedLanguage),
                recent: formatDecimal(measures.changes.recentReaching ?? 0, i18n.resolvedLanguage),
              })
        }
      />
    ) : (
      <NotComputed>{t(revision.measures?.reachCounted ? missingGroupLabel(revision) : missingChangesLabel(revision))}</NotComputed>
    ),
  };

  return (
    <Facts
      cols={{ base: 1, sm: 2, lg: 3 }}
      items={ELEMENT_VIEW_NAMES.map((name) => {
        const question = t(ELEMENT_VIEWS[name].label);
        return {
          label: question,
          value: (
            <Stack gap={4} align="flex-start">
              {answers[name]}
              <Anchor
                component={RouterLink}
                to={keep(`/repositories/${revision.repositoryId}/elements?view=${name}`)}
                size="xs"
                underline="always"
                aria-label={t("measures.answer.showListAria", { question })}
              >
                {t("measures.answer.showList")}
              </Anchor>
            </Stack>
          ),
        };
      })}
    />
  );
}

function Spread({ revision }: { revision: Revision }) {
  const { t } = useTranslation();
  const complexity = revision.measures?.complexity;
  return (
    <Stack gap="sm">
      <Title order={4} size="h5">
        {t("measures.spread.title")}
      </Title>
      {complexity?.product ? (
        <ScoreSpreadView spread={complexity.product} />
      ) : (
        <NotComputed>{t(complexity ? "measures.spread.none" : missingComplexityLabel(revision))}</NotComputed>
      )}
    </Stack>
  );
}

/** What the measures of a revision say first: who leads each question, and how the difficulty is spread. */
export default function MeasuresOverview({ revision }: { revision: Revision }) {
  const { t, i18n } = useTranslation();
  const selection = useElementSelection(revision.id);
  const why = unmeasured(revision);
  if (why) return <NotComputed>{t(UNMEASURED_LABELS[why])}</NotComputed>;
  const unread = unreadFiles(revision);
  return (
    <Stack gap="md">
      {unread > 0 && (
        <Alert color="gray" variant="light">
          {t("measures.notice.lowerBound", { value: formatCount(unread, i18n.resolvedLanguage) })}
        </Alert>
      )}
      <Questions revision={revision} onOpen={selection.open} />
      <Spread revision={revision} />
      <ElementPanel revisionId={revision.id} selection={selection} />
    </Stack>
  );
}
