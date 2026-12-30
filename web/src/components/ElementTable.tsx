import type { ReactNode } from "react";
import { Group, Table, Text } from "@mantine/core";
import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import type { ElementSummary } from "../api/elements";
import type { Revision } from "../api/revisions";
import { useKinds } from "../hooks/useKinds";
import type { ElementSortField, Measured } from "../utils/elementViews";
import { formatCount, formatDecimal } from "../utils/format";
import { referencesKnown, usedByFollowed } from "../utils/measures";
import CertainCount from "./CertainCount";
import ColumnHelp from "./ColumnHelp";
import DataTable from "./DataTable";
import ElementLink from "./ElementLink";
import GraphCategoryGlyph from "./GraphCategoryGlyph";
import QualifiedName from "./QualifiedName";
import Score from "./Score";
import SortHeader, { type SortDir } from "./SortHeader";
import TableLoadingRow from "./TableLoadingRow";

/** A row of the list. `places` says that it counts places, not elements: the revision has no fan numbers. */
function ElementRow({
  element,
  places,
  reach,
  inPeriod,
  bound,
  read,
  resolved,
  onOpen,
}: {
  element: ElementSummary;
  places: boolean;
  /** Whether the list has the column of the changes that reached many others. */
  reach: boolean;
  /** Whether the changes are those of a period, where nothing fades and so there is one number of each. */
  inPeriod: boolean;
  bound: boolean | undefined;
  /** False where nothing found is not none: the references of what the element is written in were not read. */
  read: boolean;
  resolved: boolean | undefined;
  onOpen: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const { elementKindLabel } = useKinds();
  const { complexity, fan, changes } = element.measures ?? {};
  const notMeasured = (
    <Text size="sm" c="dimmed">
      {t("measures.notMeasured")}
    </Text>
  );
  const counterparts = (sure: number | undefined, possible: number | undefined) => (
    <CertainCount
      totals={{ exact: sure ?? 0, container: 0, candidate: possible ?? 0 }}
      computed
      followed={sure !== undefined}
    />
  );
  return (
    <Table.Tr>
      <Table.Td style={{ minWidth: 140 }}>
        <ElementLink element={element} onOpen={onOpen} />
        {(element.test || element.external) && (
          <Text size="xs" c="dimmed">
            {[element.test && t("graph.node.test"), element.external && t("graph.node.external")]
              .filter(Boolean)
              .join(", ")}
          </Text>
        )}
      </Table.Td>
      <Table.Td style={{ minWidth: 200 }}>
        <Text size="sm" ff="monospace">
          <QualifiedName element={element} />
        </Text>
      </Table.Td>
      <Table.Td>
        <Group gap={6} wrap="nowrap">
          <GraphCategoryGlyph category={element.category} />
          <Text size="sm">{elementKindLabel(element.kind)}</Text>
        </Group>
      </Table.Td>
      <Table.Td>{complexity ? <Score score={complexity} /> : notMeasured}</Table.Td>
      <Table.Td>
        {places && (
          <CertainCount totals={element.usedBy} computed={bound} read={read} followed={usedByFollowed(element)} />
        )}
        {!places && (fan ? counterparts(fan.fanIn, fan.possibleFanIn) : notMeasured)}
      </Table.Td>
      <Table.Td>
        {places && <CertainCount totals={element.dependsOn} computed={bound} read={read} />}
        {!places && (fan ? counterparts(fan.fanOut, fan.possibleFanOut) : notMeasured)}
      </Table.Td>
      {reach && (
        <Table.Td>
          {changes?.reaching === undefined ? (
            // Nothing else can have it, which is not that it was not measured.
            (element.category === "FILE" || element.category === "TYPE") && notMeasured
          ) : inPeriod ? (
            formatCount(changes.reaching, i18n.resolvedLanguage)
          ) : (
            <>
              {formatDecimal(changes.recentReaching ?? 0, i18n.resolvedLanguage)}{" "}
              <Text span size="xs" c="dimmed">
                {t("measures.reachedOf", { value: formatCount(changes.reaching, i18n.resolvedLanguage) })}
              </Text>
            </>
          )}
        </Table.Td>
      )}
      <Table.Td>{changes ? formatCount(changes.total, i18n.resolvedLanguage) : notMeasured}</Table.Td>
      {!inPeriod && (
        <Table.Td>{changes ? formatDecimal(changes.recent, i18n.resolvedLanguage) : notMeasured}</Table.Td>
      )}
      <Table.Td>
        {element.unresolved === 0 && (resolved === false || !read) ? (
          <Text size="sm" c="dimmed">
            {t(resolved === false ? "indexing.notComputed" : "indexing.files.notRead")}
          </Text>
        ) : (
          formatCount(element.unresolved, i18n.resolvedLanguage)
        )}
      </Table.Td>
    </Table.Tr>
  );
}

/** The table of an element list: one page of elements, its columns by what the revision measured. */
export default function ElementTable({
  elements,
  failed,
  loading,
  empty,
  measured,
  order,
  onSort,
  reach,
  inPeriod = false,
  revision,
  onOpen,
}: {
  /** The page's rows, where they are here. */
  elements: ElementSummary[] | undefined;
  /** Without rows, a failed list shows nothing under the page's error. */
  failed: boolean;
  /** Whether it is not known yet what an empty list would mean. */
  loading: boolean;
  /** What stands in the table where the list has no rows. */
  empty: ReactNode;
  measured: Measured;
  /** The order that is shown. */
  order: { field: ElementSortField; dir: SortDir };
  onSort: (field: ElementSortField, dir: SortDir) => void;
  /** Whether the list has the column of the changes that reached many others. */
  reach: boolean;
  /** Whether the changes are those of a period. */
  inPeriod?: boolean;
  revision: Revision | undefined;
  onOpen: (elementId: number) => void;
}) {
  const { t } = useTranslation();
  const places = measured.fan === false;
  const columns = (reach ? 10 : 9) - (inPeriod ? 1 : 0);
  // In a period the recent changes are all of them, so an order by the one column that is gone shows on the other.
  const ordered = inPeriod && order.field === "recentChanges" ? "changes" : order.field;
  const bound = revision && revision.dependencies !== undefined;
  const resolved = revision && revision.resolution !== undefined;
  const about = (label: string, words: ParseKeys) => <ColumnHelp column={label}>{t(words)}</ColumnHelp>;
  const sortHeader = (field: ElementSortField, label: string, help?: ParseKeys) => (
    <SortHeader
      help={help && about(label, help)}
      field={field}
      label={label}
      activeField={ordered}
      activeDir={order.dir}
      // Against the order that is shown, which is not the stored one where a measure is missing.
      onToggle={(chosen) => onSort(chosen, chosen === ordered && order.dir === "asc" ? "desc" : "asc")}
    />
  );

  // Without the measure the column stays, says so in every row and orders nothing.
  const measureHeader = (field: ElementSortField, label: string, help: ParseKeys, there: boolean | undefined) =>
    there === false ? (
      <Table.Th aria-label={label}>
        <Group gap={2} wrap="nowrap">
          {label}
          {about(label, help)}
        </Group>
      </Table.Th>
    ) : (
      sortHeader(field, label, help)
    );

  const renderBody = () => {
    if (elements && elements.length > 0) {
      return elements.map((element) => (
        <ElementRow
          key={element.id}
          element={element}
          places={places}
          reach={reach}
          inPeriod={inPeriod}
          bound={bound}
          read={referencesKnown(element)}
          resolved={resolved}
          onOpen={onOpen}
        />
      ));
    }
    if (failed) return null;
    // Until the revision is here, what an empty list means is not known.
    if (loading) return <TableLoadingRow colSpan={columns} />;
    return (
      <Table.Tr>
        <Table.Td colSpan={columns}>{empty}</Table.Td>
      </Table.Tr>
    );
  };

  return (
    <Table.ScrollContainer minWidth={reach ? 1240 : 1120}>
      <DataTable label={t("indexing.nav.elements")}>
        <Table.Thead>
          <Table.Tr>
            {sortHeader("name", t("common.field.name"))}
            {sortHeader("qualifiedName", t("elements.qualifiedName"))}
            <Table.Th>{t("elements.kind")}</Table.Th>
            {measureHeader("cognitive", t("measures.column.cognitive"), "measures.explain.cognitive", measured.complexity)}
            {places
              ? sortHeader("depIn", t("measures.column.usedByPlaces"), "measures.explain.usedByPlaces")
              : sortHeader("fanIn", t("elements.usedBy"), "measures.explain.usedBy")}
            {places
              ? sortHeader("depOut", t("measures.column.dependsOnPlaces"), "measures.explain.dependsOnPlaces")
              : sortHeader("fanOut", t("measures.column.uses"), "measures.explain.uses")}
            {reach &&
              measureHeader(
                "recentReaching",
                t("measures.column.reached"),
                inPeriod ? "period.reachedHelp" : "measures.explain.reached",
                measured.reach,
              )}
            {measureHeader("changes", t("measures.column.changes"), "measures.explain.changes", measured.changes)}
            {!inPeriod &&
              measureHeader("recentChanges", t("measures.column.recent"), "measures.explain.recent", measured.changes)}
            <Table.Th>{t("elements.unresolved")}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>{renderBody()}</Table.Tbody>
      </DataTable>
    </Table.ScrollContainer>
  );
}
