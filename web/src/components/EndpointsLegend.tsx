import type { ReactNode } from "react";
import { Group, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import classes from "./Endpoints.module.css";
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

/** The dot of a cell whose endpoints were followed to no table. */
export function NoTableDot() {
  return (
    <svg width={8} height={8} aria-hidden="true" className={classes.dot} data-none="">
      <circle cx={4} cy={4} r={2} />
    </svg>
  );
}

/** What the marks of the tree say: those of tables where there are any, and those of what is not known where it is so. */
export default function EndpointsLegend({ tables, notFollowed, cut }: { tables: boolean; notFollowed: boolean; cut: boolean }) {
  const { t } = useTranslation();
  const sign = (letter: string) => (
    <span className={classes.sign} aria-hidden="true">
      {letter}
    </span>
  );
  return (
    <Group component="ul" aria-label={t("endpoints.legend.label")} gap="8px 16px" p={0} m={0} style={{ listStyle: "none" }}>
      {tables && (
        <>
          <Item mark={<AccessMark access="READS" />}>{t("endpoints.legend.reads")}</Item>
          <Item mark={<AccessMark access="WRITES" />}>{t("endpoints.legend.writes")}</Item>
          <Item>{t("endpoints.legend.size")}</Item>
          <Item
            mark={
              <>
                <AccessMark access="READS" hollow />
                <AccessMark access="WRITES" hollow />
              </>
            }
          >
            {t("endpoints.legend.hollow")}
          </Item>
        </>
      )}
      <Item mark={<NoTableDot />}>{t("endpoints.legend.none")}</Item>
      {notFollowed && <Item mark={sign("?")}>{t("endpoints.legend.notFollowed")}</Item>}
      {cut && <Item mark={sign("+")}>{t("endpoints.legend.cut")}</Item>}
    </Group>
  );
}
