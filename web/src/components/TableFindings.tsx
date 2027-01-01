import { Fragment, type ReactNode } from "react";
import { List, Text } from "@mantine/core";
import { Trans, useTranslation } from "react-i18next";
import type { TableSummary } from "../api/tables";
import type { Named } from "../utils/fileGroups";
import { formatCount } from "../utils/format";
import type { Findings } from "../utils/tables";
import PackageName from "./PackageName";
import TableName from "./TableName";

/** As many tables as a sentence names before it counts the rest. */
const NAMED = { written: 3, unused: 10 };

/** Names in a sentence. The sentence sets it as one thing (`<list/>`), so it takes its items and no children. */
function Listed({ items, between, more = 0 }: { items: ReactNode[]; between: string; more?: number }) {
  const { t, i18n } = useTranslation();
  return (
    <>
      {items.map((item, index) => (
        <Fragment key={index}>
          {index > 0 && between}
          {item}
        </Fragment>
      ))}
      {more > 0 && ` ${t("tables.find.more", { value: formatCount(more, i18n.resolvedLanguage) })}`}
    </>
  );
}

/**
 * What stands out, in sentences, before the picture is read. Numbers are of sure uses; what only candidates say is said
 * apart.
 */
export default function TableFindings({
  findings,
  names,
  holders,
  tests,
  onChoose,
  onOpen,
}: {
  findings: Findings;
  names: Map<number, Named>;
  holders: Map<number, string>;
  /** Whether test code is counted. */
  tests: boolean;
  onChoose: (tableId: number) => void;
  onOpen: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const count = (number: number) => formatCount(number, i18n.resolvedLanguage);
  const value = (number: number) => ({ count: number, value: count(number) });
  const table = (one: TableSummary) => <TableName table={one} holder={holders.get(one.id)} onOpen={onChoose} />;
  const packageName = (id: number) => <PackageName named={names.get(id)!} form="short" leadsTo={{ id, onOpen }} />;
  const apart = (number: number) => number > 0 && ` ${t("tables.find.candidates", { value: count(number) })}`;
  const { total, read, possiblyRead, written, possiblyWritten, reader, most, unused } = findings;

  return (
    <List size="sm" spacing={2} aria-label={t("tables.find.label")}>
      <List.Item>
        {read === 0 ? t("tables.find.readNone") : t("tables.find.read", { ...value(read), total: count(total) })}
        {apart(possiblyRead)}{" "}
        {written.length === 0 ? (
          t("tables.find.writtenNone")
        ) : (
          <Trans
            i18nKey="tables.find.written"
            count={written.length}
            values={{ value: count(written.length) }}
            components={{
              list: (
                <Listed
                  between="; "
                  more={written.length - NAMED.written}
                  items={written.slice(0, NAMED.written).map((one) => (
                    <Trans
                      i18nKey="tables.find.by"
                      components={{
                        name: table(one.table),
                        list: <Listed between=", " items={one.by.map(packageName)} />,
                      }}
                    />
                  ))}
                />
              ),
            }}
          />
        )}
        {apart(possiblyWritten)}
      </List.Item>
      {reader && (
        <List.Item>
          <Trans
            i18nKey="tables.find.reader"
            values={{ value: count(reader.tables) }}
            components={{ name: packageName(reader.packageId) }}
          />{" "}
          {reader.declares === 0
            ? t("tables.find.declaresNone")
            : t("tables.find.declares", { value: count(reader.declares) })}
          {apart(reader.possibly)}
        </List.Item>
      )}
      {most && (
        <List.Item>
          <Trans i18nKey="tables.find.used" values={{ value: count(most.packages) }} components={{ name: table(most.table) }} />
          {apart(most.possibly)}
        </List.Item>
      )}
      {unused.length > 0 && (
        <List.Item>
          <Text span inherit>
            <Trans
              i18nKey={tests ? "tables.find.unused" : "tables.find.unusedOutsideTests"}
              components={{
                list: (
                  <Listed
                    between=", "
                    more={unused.length - NAMED.unused}
                    items={unused.slice(0, NAMED.unused).map(table)}
                  />
                ),
              }}
            />
          </Text>
        </List.Item>
      )}
    </List>
  );
}
