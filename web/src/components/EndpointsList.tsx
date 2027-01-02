import { Fragment, useId, useState } from "react";
import { Button, Table } from "@mantine/core";
import { IconChevronDown, IconChevronRight } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { EndpointSummary, EndpointTable } from "../api/endpoints";
import type { Leads } from "../utils/endpoints";
import type { Access } from "../utils/tables";
import DataTable from "./DataTable";
import ElementLink from "./ElementLink";
import EndpointLink from "./EndpointLink";
import ScrollRegion from "./ScrollRegion";
import SourcePlace from "./SourcePlace";
import TableName from "./TableName";

/** The facts of the tree as a table, closed until asked for, with every table by its name. */
export default function EndpointsList({
  endpoints,
  leads,
  tables,
  holders,
  modules,
  grouped,
  onChoose,
  onTable,
  onOpen,
}: {
  endpoints: EndpointSummary[];
  leads: Leads;
  tables: Map<number, EndpointTable>;
  holders: Map<number, string>;
  modules: Map<number, string>;
  grouped: boolean;
  onChoose: (endpointId: number) => void;
  onTable: (tableId: number) => void;
  onOpen: (elementId: number) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const id = useId();
  const label = t("endpoints.list.label");

  const led = (endpoint: EndpointSummary, access: Access) => {
    if (!endpoint.followed) return t("endpoints.list.notFollowed");
    const found = (leads.get(endpoint.id) ?? []).filter((lead) => lead.access === access);
    // With no table at all, stopping early can have missed none.
    const more = endpoint.cut && tables.size > 0;
    return (
      <>
        {found.map((lead, index) => (
          <Fragment key={lead.tableId}>
            {index > 0 && ", "}
            <TableName table={tables.get(lead.tableId)!} holder={holders.get(lead.tableId)} onOpen={onTable} />
            {lead.possible && ` (${t("endpoints.chip.possible")})`}
          </Fragment>
        ))}
        {found.length === 0 && !more && t("endpoints.list.none")}
        {more && ` ${t("endpoints.list.cut")}`}
      </>
    );
  };

  const row = (endpoint: EndpointSummary) => {
    const { moduleId, holderName, handlerName } = endpoint;
    const module = moduleId === undefined ? undefined : modules.get(moduleId);
    const handler = [holderName, handlerName].filter((part) => part !== undefined).join(".");
    return (
      <Table.Tr key={endpoint.id}>
        <Table.Th scope="row" fw={400}>
          <EndpointLink endpoint={endpoint} onOpen={onChoose} />
        </Table.Th>
        {grouped && (
          <Table.Td>{module !== undefined && <ElementLink element={{ id: moduleId!, name: module }} onOpen={onOpen} fw={400} />}</Table.Td>
        )}
        <Table.Td>
          <ElementLink element={{ id: endpoint.handlerId, name: handler }} onOpen={onOpen} fw={400} />
        </Table.Td>
        <Table.Td>
          <SourcePlace path={endpoint.filePath} lineStart={endpoint.line} elementId={endpoint.fileId} onOpen={onOpen} />
        </Table.Td>
        <Table.Td>{led(endpoint, "WRITES")}</Table.Td>
        <Table.Td>{led(endpoint, "READS")}</Table.Td>
      </Table.Tr>
    );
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
        {t("endpoints.list.toggle")}
      </Button>
      {open && (
        <div id={id}>
          <ScrollRegion label={label} minWidth={720}>
            <DataTable label={label}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t("endpoints.list.endpoint")}</Table.Th>
                  {grouped && <Table.Th>{t("endpoints.list.module")}</Table.Th>}
                  <Table.Th>{t("endpoints.list.handler")}</Table.Th>
                  <Table.Th>{t("endpoints.list.place")}</Table.Th>
                  <Table.Th>{t("endpoints.list.canWrite")}</Table.Th>
                  <Table.Th>{t("endpoints.list.canRead")}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>{endpoints.map(row)}</Table.Tbody>
            </DataTable>
          </ScrollRegion>
        </div>
      )}
    </div>
  );
}
