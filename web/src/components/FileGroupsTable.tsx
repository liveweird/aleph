import { Fragment, useId, useState } from "react";
import { Button, Table } from "@mantine/core";
import { IconChevronDown, IconChevronRight } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { FileGroups } from "../api/fileGroups";
import { groupNames, groupRows, packageNames, type About } from "../utils/fileGroups";
import { formatCount } from "../utils/format";
import DataTable from "./DataTable";
import FileGroupName, { ABOUT_LABELS } from "./FileGroupName";
import PackageName from "./PackageName";
import ScrollRegion from "./ScrollRegion";

/** The groups of the picture as a table, closed until asked for. Its packages and central files lead to their elements. */
export default function FileGroupsTable({ data, onOpen }: { data: FileGroups; onOpen: (elementId: number) => void }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const id = useId();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const groups = groupNames(data);
  const names = packageNames(data);
  const centralFiles = new Map(data.groups.map((group) => [group.id, group.centralFile.id]));
  const name = (about: About) => {
    if (about.kind === "group") {
      return <FileGroupName name={groups.get(about.id)!} central={{ id: centralFiles.get(about.id)!, onOpen }} />;
    }
    if (about.kind === "package") {
      return <PackageName named={names.get(about.id)!} form="full" leadsTo={{ id: about.id, onOpen }} />;
    }
    return t(ABOUT_LABELS[about.kind as keyof typeof ABOUT_LABELS]);
  };
  const label = t("fileGroups.table.label");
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
        {t("fileGroups.table.toggle")}
      </Button>
      {open && (
        <div id={id}>
          <ScrollRegion label={label} minWidth={560}>
            <DataTable label={label}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t("fileGroups.table.group")}</Table.Th>
                  <Table.Th ta="right">{t("fileGroups.table.files")}</Table.Th>
                  <Table.Th ta="right">{t("fileGroups.table.steady")}</Table.Th>
                  <Table.Th>{t("fileGroups.table.packages")}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {groupRows(data).map((row) => (
                  <Table.Tr key={row.key}>
                    <Table.Td>{name(row.about)}</Table.Td>
                    <Table.Td ta="right">{count(row.files)}</Table.Td>
                    <Table.Td ta="right">
                      {/* Rounded down: 100% is said only where every file is steady. */}
                      {row.steady === undefined ? "–" : `${count(Math.floor((100 * row.steady) / row.files))}%`}
                    </Table.Td>
                    <Table.Td>
                      {row.packages.map((held, index) => (
                        <Fragment key={held.about.kind === "package" ? held.about.id : held.about.kind}>
                          {index > 0 && ", "}
                          {name(held.about)} {count(held.files)}
                        </Fragment>
                      ))}
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </DataTable>
          </ScrollRegion>
        </div>
      )}
    </div>
  );
}
