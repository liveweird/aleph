import { Fragment, useId, useState } from "react";
import { Button, Table } from "@mantine/core";
import { IconChevronDown, IconChevronRight } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { TableRelation, TableSummary } from "../api/tables";
import type { Named } from "../utils/fileGroups";
import { formatCount } from "../utils/format";
import { linksOf, possibleOf, sureOf, type Access, type TableGroup, type UsedBy } from "../utils/tables";
import DataTable from "./DataTable";
import PackageName from "./PackageName";
import ScrollRegion from "./ScrollRegion";
import TableName from "./TableName";

/**
 * The facts of the pictures as a table, closed until asked for, with every package and none folded: for each table who
 * reads and writes it, and which tables it refers to.
 */
export default function TablesList({
  groups,
  used,
  relations,
  names,
  holders,
  onChoose,
  onOpen,
}: {
  groups: TableGroup[];
  used: UsedBy;
  relations: TableRelation[];
  names: Map<number, Named>;
  holders: Map<number, string>;
  onChoose: (tableId: number) => void;
  onOpen: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const id = useId();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const label = t("tables.list.label");
  const packageName = (packageId: number) => (
    <PackageName named={names.get(packageId)!} form="short" leadsTo={{ id: packageId, onOpen }} />
  );

  const usersOf = (table: TableSummary, access: Access) =>
    [...(used.get(table.id) ?? [])]
      .map(([packageId, counts]) => ({ packageId, sure: sureOf(counts, access), possible: possibleOf(counts, access) }))
      .filter((one) => one.sure + one.possible > 0)
      .map((one, index) => (
        <Fragment key={one.packageId}>
          {index > 0 && ", "}
          {packageName(one.packageId)}
          {one.sure > 0 && ` ${count(one.sure)}`}
          {one.possible > 0 && ` ${t("indexing.candidates", { value: count(one.possible) })}`}
        </Fragment>
      ));

  const rows = () => {
    const tables = new Map(groups.flatMap((group) => group.tables).map((table) => [table.id, table]));
    const all = linksOf(relations);
    // A filtered list still names what its tables refer to among those it lists; the rest is in the panel.
    const targetsOf = (table: TableSummary) => {
      const targets = new Map<number, boolean>();
      for (const { fromId, toId, relation } of all) {
        if (fromId !== table.id || !tables.has(toId)) continue;
        targets.set(toId, (targets.get(toId) ?? true) && relation.certainty === "CANDIDATE");
      }
      return [...targets].map(([toId, candidate], index) => (
        <Fragment key={toId}>
          {index > 0 && ", "}
          <TableName table={tables.get(toId)!} holder={holders.get(toId)} onOpen={onChoose} />
          {candidate && ` (${t("graph.certainty.CANDIDATE")})`}
        </Fragment>
      ));
    };
    return [...tables.values()].map((table) => (
      <Table.Tr key={table.id}>
        <Table.Th scope="row" fw={400}>
          <TableName table={table} holder={holders.get(table.id)} onOpen={onChoose} />
        </Table.Th>
        <Table.Td>{packageName(table.packageId)}</Table.Td>
        <Table.Td>{usersOf(table, "READS")}</Table.Td>
        <Table.Td>{usersOf(table, "WRITES")}</Table.Td>
        <Table.Td>{targetsOf(table)}</Table.Td>
      </Table.Tr>
    ));
  };

  return (
    <div>
      <Button
        variant="subtle"
        color="gray"
        size="xs"
        leftSection={open ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
      >
        {t("tables.list.toggle")}
      </Button>
      {open && (
        <div id={id}>
          <ScrollRegion label={label} minWidth={720}>
            <DataTable label={label}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t("tables.list.table")}</Table.Th>
                  <Table.Th>{t("tables.list.package")}</Table.Th>
                  <Table.Th>{t("tables.list.readBy")}</Table.Th>
                  <Table.Th>{t("tables.list.writtenBy")}</Table.Th>
                  <Table.Th>{t("tables.list.refersTo")}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>{rows()}</Table.Tbody>
            </DataTable>
          </ScrollRegion>
        </div>
      )}
    </div>
  );
}
