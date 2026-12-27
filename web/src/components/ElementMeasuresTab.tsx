import type { ReactNode } from "react";
import { Alert, Stack, Table, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { ElementDetail, ElementDetailComplexity, ElementDetailFan } from "../api/elements";
import type { Revision } from "../api/revisions";
import { formatCount, formatShare } from "../utils/format";
import {
  FAN_LEVEL_LABELS,
  holdsNoCode,
  ROLE_LABELS,
  UNMEASURED_LABELS,
  unmeasured,
  unreadFiles,
} from "../utils/measures";
import CertainCount from "./CertainCount";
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

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack component="section" gap="sm">
      <Title order={3} size="h5">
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
                  {file === undefined ? item.line : <SourcePlace path={file} lineStart={item.line} />}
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
            value: <CertainCount totals={{ exact: fan.fanIn, container: 0, candidate: fan.possibleFanIn }} computed />,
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

/** What was measured on one element: how hard it is to read and what it is joined to. */
export default function ElementMeasuresTab({ element, revision }: MeasuresProps) {
  const { t, i18n } = useTranslation();
  const why = unmeasured(revision);
  if (why === "NOTHING_READ") return <NotComputed>{t(UNMEASURED_LABELS[why])}</NotComputed>;
  const { measures } = element;
  if (!measures && element.external) return <NotComputed>{t("measures.drawer.external")}</NotComputed>;
  if (why) return <NotComputed>{t(UNMEASURED_LABELS[why])}</NotComputed>;

  const missing = <NotComputed>{t("measures.none")}</NotComputed>;
  const unread = unreadFiles(revision);
  return (
    <Stack gap="lg">
      {element.fileStatus === "SYNTAX_ERRORS" && (
        <Alert color="gray" variant="light">
          {t("measures.drawer.syntaxErrors")}
        </Alert>
      )}
      {holdsNoCode(element.category) && unread > 0 && (
        <Alert color="gray" variant="light">
          {t("measures.drawer.lowerBound", { value: formatCount(unread, i18n.resolvedLanguage) })}
        </Alert>
      )}
      <Part title={t("measures.drawer.complexity")}>
        {measures?.complexity ? <Complexity element={element} complexity={measures.complexity} /> : missing}
      </Part>
      <Part title={t("measures.fan.title")}>
        {measures?.fan ? <Fan element={element} revision={revision} fan={measures.fan} /> : missing}
      </Part>
    </Stack>
  );
}
