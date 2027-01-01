import type { ReactNode } from "react";
import { Group, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { TablesView } from "../hooks/useTablesAddress";
import { CertaintyLine } from "./CertaintyBadge";
import classes from "./Tables.module.css";
import { AccessMark } from "./TableUseMark";

function Item({ children, mark }: { children: string; mark?: ReactNode }) {
  return (
    <Group component="li" gap={6} wrap="nowrap">
      {mark}
      <Text component="span" size="xs">
        {children}
      </Text>
    </Group>
  );
}

/** What the marks of the matrix, or the lines of the picture of relations, say. */
export default function TablesLegend({ view }: { view: TablesView }) {
  const { t } = useTranslation();
  return (
    <Stack gap={4}>
      <Group component="ul" aria-label={t("tables.legend.label")} gap="8px 16px" p={0} m={0} style={{ listStyle: "none" }}>
        {view === "use" ? (
          <>
            <Item mark={<AccessMark access="READS" />}>{t("tables.legend.reads")}</Item>
            <Item mark={<AccessMark access="WRITES" />}>{t("tables.legend.writes")}</Item>
            <Item>{t("tables.legend.size")}</Item>
            <Item
              mark={
                <>
                  <AccessMark access="READS" hollow />
                  <AccessMark access="WRITES" hollow />
                </>
              }
            >
              {t("tables.legend.hollow")}
            </Item>
            <Item mark={<span className={classes.own} aria-hidden="true" />}>{t("tables.legend.own")}</Item>
          </>
        ) : (
          <>
            <Item mark={<CertaintyLine certainty="EXACT" />}>{t("tables.legend.certain")}</Item>
            <Item mark={<CertaintyLine certainty="CANDIDATE" />}>{t("tables.legend.candidate")}</Item>
          </>
        )}
      </Group>
      {view === "use" && (
        <Text size="xs" c="dimmed">
          {t("tables.legend.click")}
        </Text>
      )}
    </Stack>
  );
}
