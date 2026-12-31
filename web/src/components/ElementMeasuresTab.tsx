import type { ReactNode } from "react";
import { Alert, Anchor, Stack, Table, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import {
  listElementCommits,
  type ElementChanges,
  type ElementDetail,
  type ElementDetailComplexity,
  type ElementDetailFan,
} from "../api/elements";
import type { Revision } from "../api/revisions";
import { usePeriod } from "../hooks/usePeriod";
import { formatCount, formatDecimal, formatShare } from "../utils/format";
import {
  FAN_LEVEL_LABELS,
  FEWEST_FOR_SHARE,
  holdsNoCode,
  missingChangesLabel,
  ROLE_LABELS,
  UNMEASURED_LABELS,
  unmeasured,
  holdsSettings,
  isDerived,
  usedByFollowed,
  unreadFiles,
} from "../utils/measures";
import { isSettingsKind, isTableKind } from "../utils/indexLabels";
import { periodSentence } from "../utils/period";
import { reachPath } from "../utils/reachLayout";
import CertainCount from "./CertainCount";
import CoChangedWith from "./CoChangedWith";
import CommitsToggle from "./CommitsToggle";
import DataTable from "./DataTable";
import Facts, { type Fact } from "./Facts";
import NotComputed from "./NotComputed";
import ScrollRegion from "./ScrollRegion";
import Score from "./Score";
import SourcePlace from "./SourcePlace";
import classes from "../theme.module.css";

interface MeasuresProps {
  element: ElementDetail;
  revision: Revision;
}

function Part({ title, order, children }: { title: string; order: 3 | 4; children: ReactNode }) {
  return (
    <Stack component="section" gap="sm">
      <Title order={order} size="h5">
        {title}
      </Title>
      {children}
    </Stack>
  );
}

/** The constructs that add to the element's own score, by line. */
function Constructs({ element, own }: { element: ElementDetail; own: ElementDetailComplexity }) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const { constructs } = own;
  if (!constructs) return own.own ? <Text size="sm">{t("measures.drawer.noConstructs")}</Text> : null;
  const { items, total, withPoints } = constructs;
  // Every construct is written in the element's own file, whose whole path stands above the tabs.
  const file = element.path?.split("/").at(-1);
  const label = t("measures.drawer.constructs");
  return (
    <Stack gap="xs">
      <Text size="sm" fw={600}>
        {label}
      </Text>
      <Text size="xs" c="dimmed">
        {items.length < withPoints
          ? t("measures.drawer.constructsCut", {
              listed: count(items.length),
              withPoints: count(withPoints),
              total: count(total),
            })
          : t("measures.drawer.constructsCount", { withPoints: count(withPoints), total: count(total) })}
      </Text>
      <ScrollRegion label={label} minWidth={480}>
        <DataTable label={label}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t("measures.drawer.place")}</Table.Th>
              <Table.Th>{t("measures.drawer.construct")}</Table.Th>
              <Table.Th ta="right">{t("measures.drawer.level")}</Table.Th>
              <Table.Th ta="right">{t("measures.drawer.points")}</Table.Th>
              <Table.Th>{t("measures.drawer.inLambda")}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {items.map((item, index) => (
              <Table.Tr key={index}>
                <Table.Td className={classes.wholePlace}>
                  {element.path === undefined ? (
                    item.line
                  ) : (
                    <SourcePlace path={element.path} shown={file} lineStart={item.line} />
                  )}
                </Table.Td>
                <Table.Td>{t(item.role ? ROLE_LABELS[item.role] : "measures.role.unknown")}</Table.Td>
                <Table.Td ta="right">{count(item.level)}</Table.Td>
                <Table.Td ta="right">{count(item.points)}</Table.Td>
                <Table.Td>{t(item.inPassedFunction ? "measures.drawer.yes" : "measures.drawer.no")}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </DataTable>
      </ScrollRegion>
    </Stack>
  );
}

function Complexity({ element, complexity }: { element: ElementDetail; complexity: ElementDetailComplexity }) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const { own, percentile } = complexity;
  const facts: Fact[] = [
    { label: t("measures.drawer.total"), value: <Score score={complexity} />, hint: t("measures.drawer.totalHint") },
  ];
  if (own) {
    facts.push(
      { label: t("measures.drawer.own"), value: <Score score={own} />, hint: t("measures.drawer.ownHint") },
      {
        label: t("measures.drawer.cyclomatic"),
        value: count(own.cyclomatic),
        hint: t("measures.drawer.ownCodeOnly"),
      },
      {
        label: t("measures.drawer.depth"),
        value: own.depth === undefined ? t("measures.drawer.notKept") : count(own.depth),
        hint: t("measures.drawer.ownCodeOnly"),
      },
    );
  } else {
    facts.push({
      label: t("measures.drawer.own"),
      value: t(holdsNoCode(element.category) ? "measures.drawer.noCode" : "measures.notMeasured"),
    });
  }
  let placed;
  if (percentile !== undefined) {
    // Rounded down: 0 also stands for a few, fewer than one in a hundred, that score lower.
    placed = t(percentile === 0 ? "measures.drawer.percentileUnderOne" : "measures.drawer.percentile", {
      percent: formatShare(Math.max(percentile, 1), 100, i18n.resolvedLanguage),
    });
  }
  return (
    <>
      <Facts items={facts} cols={{ base: 1, xs: 2 }} />
      {placed && <Text size="sm">{placed}</Text>}
      {complexity.inPassed > 0 && (
        <Text size="xs" c="dimmed">
          {t("measures.lambdasHint")}
        </Text>
      )}
      <Constructs element={element} own={complexity} />
    </>
  );
}

function Fan({ element, revision, fan }: { element: ElementDetail; revision: Revision; fan: ElementDetailFan }) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const total = revision.resolution?.total;
  const share = total && total.unresolved > 0 ? formatShare(total.unresolved, total.references, i18n.resolvedLanguage) : undefined;
  return (
    <>
      <Facts
        cols={{ base: 1, xs: 2 }}
        items={[
          {
            label: t("measures.fan.usedBy"),
            value: (
              <CertainCount
                totals={{ exact: fan.fanIn ?? 0, container: 0, candidate: fan.possibleFanIn ?? 0 }}
                computed
                followed={usedByFollowed(element)}
              />
            ),
          },
          {
            label: t("measures.fan.uses"),
            value: (
              <CertainCount
                totals={{ exact: fan.fanOut, container: 0, candidate: fan.possibleFanOut }}
                computed
                read={element.referencesRead !== false}
              />
            ),
          },
        ]}
      />
      <Text size="xs" c="dimmed">
        {t(FAN_LEVEL_LABELS[fan.level])} {t(element.test ? "measures.fan.ruleTest" : "measures.fan.rule")}
      </Text>
      {element.unresolved > 0 && (
        <Text size="sm">{t("measures.fan.unresolvedInside", { value: count(element.unresolved) })}</Text>
      )}
      {share !== undefined && <Text size="sm">{t("measures.fan.unresolvedRevision", { percent: share })}</Text>}
    </>
  );
}

function Changes({
  element,
  revision,
  changes,
  onOpenElement,
}: MeasuresProps & { changes: ElementChanges; onOpenElement?: (elementId: number) => void }) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const { keep, query, key } = usePeriod();
  // The period the numbers count, as the answer says it: in one nothing fades, so there is no second number.
  const { period } = element;
  const known = changes.total - changes.unknownKind;
  const share = known >= FEWEST_FOR_SHARE ? formatShare(changes.fixes, known, i18n.resolvedLanguage) : undefined;
  const facts: Fact[] = [
    { label: t("measures.changes.total"), value: count(changes.total), hint: t("measures.changes.totalHint") },
  ];
  if (!period) {
    facts.push({
      label: t("measures.changes.recent"),
      value: formatDecimal(changes.recent, i18n.resolvedLanguage),
      hint: t("measures.changes.recentHint"),
    });
  }
  if (changes.reaching !== undefined) {
    const file = element.category === "FILE";
    facts.push({
      label: t(file ? "reach.panel.files" : "reach.panel.declarations"),
      value: count(changes.reaching),
      hint: period
        ? t("period.reachHint")
        : t("reach.panel.hint", { value: formatDecimal(changes.recentReaching ?? 0, i18n.resolvedLanguage) }),
    });
  }
  if (changes.total > 0) {
    facts.push(
      {
        label: t("measures.changes.fixes"),
        value: count(changes.fixes),
        hint: share && t("measures.changes.share", { percent: share, known: count(known) }),
      },
      {
        label: t("measures.changes.unknown"),
        value: count(changes.unknownKind),
        hint: t("measures.changes.unknownHint"),
      },
    );
  }
  return (
    <>
      {/* Here too, since a panel covers the line under the pages of the repository. */}
      {period && (
        <Text size="sm">
          {period.commits === 0 ? t("period.none") : periodSentence(t, period, i18n.resolvedLanguage)}
        </Text>
      )}
      <Facts items={facts} cols={{ base: 1, xs: 2 }} />
      {element.category === "FILE" && (changes.reaching ?? 0) > 0 && (
        <Anchor component={RouterLink} to={keep(reachPath(revision.repositoryId, revision.id, element.id))} size="sm" underline="always">
          {t("reach.show")}
        </Anchor>
      )}
      {!period && changes.hotspot !== undefined && changes.hotspot > 0 && (
        <Text size="sm">
          {t("measures.changes.place", { percent: formatShare(changes.hotspot, 1000, i18n.resolvedLanguage) })}
        </Text>
      )}
      <Text size="xs" c="dimmed">
        {t(holdsSettings(element) ? "measures.changes.settingsRule" : "measures.changes.rule")}
      </Text>
      {changes.total > 0 && (
        <CommitsToggle
          // Another element's commits start closed.
          key={element.id}
          label={t("measures.changes.commits")}
          queryKey={["element-commits", revision.id, element.id, ...key]}
          onOpenElement={onOpenElement}
          load={(page, pageSize) => listElementCommits(revision.id, element.id, { page, pageSize, ...query })}
        />
      )}
    </>
  );
}

/** Why an element of a revision that was measured does not say how often it changed. */
function missingChanges(element: ElementDetail, revision: Revision) {
  if (!revision.measures?.changesCounted) return missingChangesLabel(revision);
  // A settings file has its history as a whole, and its keys none of their own.
  const key = element.category === "VALUE" && holdsSettings(element);
  return key ? "measures.changes.keysNotFollowed" : "measures.changes.noBeginning";
}

/**
 * What was measured on one element: how hard it is to read, what it is joined to and how often it changed, and of a file
 * what changes with it.
 */
export default function ElementMeasuresTab({
  element,
  revision,
  onOpenElement,
  partOrder = 3,
}: MeasuresProps & {
  onOpenElement?: (elementId: number) => void;
  /** The level of the headings of its parts: 4 where the measures have a heading of their own above them. */
  partOrder?: 3 | 4;
}) {
  const { t, i18n } = useTranslation();
  const why = unmeasured(revision);
  if (why === "NOTHING_READ") return <NotComputed>{t(UNMEASURED_LABELS[why])}</NotComputed>;
  const { measures } = element;
  if (!measures && element.external) return <NotComputed>{t("measures.drawer.external")}</NotComputed>;
  // Read from the history and not measured on the element, so a file without measures has it too.
  const together = element.category === "FILE" && !element.external && (
    <Part order={partOrder} title={t("coChanges.panel.title")}>
      <CoChangedWith revision={revision} elementId={element.id} onOpenElement={onOpenElement} />
    </Part>
  );
  if (why) {
    return (
      <Stack gap="lg">
        <NotComputed>{t(UNMEASURED_LABELS[why])}</NotComputed>
        {together}
      </Stack>
    );
  }

  const missing = <NotComputed>{t("measures.none")}</NotComputed>;
  const unread = unreadFiles(revision);
  return (
    <Stack gap="lg">
      {element.fileStatus === "SYNTAX_ERRORS" && (
        <Alert color="gray" variant="light">
          {t(isSettingsKind(element.kind) ? "measures.drawer.settingsNotTaken" : "measures.drawer.syntaxErrors")}
        </Alert>
      )}
      {holdsNoCode(element.category) && unread > 0 && (
        <Alert color="gray" variant="light">
          {t("measures.drawer.lowerBound", { value: formatCount(unread, i18n.resolvedLanguage) })}
        </Alert>
      )}
      {isDerived(element) ? (
        <NotComputed>
          {t(isTableKind(element.kind) ? "measures.drawer.derivedTable" : "measures.drawer.derived")}
        </NotComputed>
      ) : (
        <>
          <Part order={partOrder} title={t("measures.drawer.complexity")}>
            {measures?.complexity ? <Complexity element={element} complexity={measures.complexity} /> : missing}
          </Part>
          <Part order={partOrder} title={t("measures.fan.title")}>
            {measures?.fan ? <Fan element={element} revision={revision} fan={measures.fan} /> : missing}
          </Part>
        </>
      )}
      <Part order={partOrder} title={t("measures.changes.title")}>
        {measures?.changes ? (
          <Changes
            element={element}
            revision={revision}
            changes={measures.changes}
            onOpenElement={onOpenElement}
          />
        ) : (
          <NotComputed>{t(missingChanges(element, revision))}</NotComputed>
        )}
      </Part>
      {together}
    </Stack>
  );
}
