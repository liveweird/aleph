import { Anchor, List } from "@mantine/core";
import { Trans, useTranslation } from "react-i18next";
import type { EndpointSummary, EndpointTable } from "../api/endpoints";
import type { Findings } from "../utils/endpoints";
import { formatCount } from "../utils/format";
import EndpointLink from "./EndpointLink";
import Listed from "./Listed";
import TableName from "./TableName";

/** As many tables no endpoint leads to as the sentence names before it counts the rest. */
const NAMED = 10;

/**
 * What stands out, in sentences, before the picture is read. Each says only what what was followed can tell: what was not
 * followed or only in part is said apart.
 */
export default function EndpointFindings({
  findings,
  holders,
  tests,
  writeOnly,
  onWrites,
  onReveal,
  onTable,
}: {
  findings: Findings;
  holders: Map<number, string>;
  /** Whether test code is counted. */
  tests: boolean;
  writeOnly: boolean;
  onWrites: (writeOnly: boolean) => void;
  /** Chooses an endpoint and brings it into view. */
  onReveal: (endpointId: number) => void;
  /** Shows the endpoints of a table. */
  onTable: (tableId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const count = (number: number) => formatCount(number, i18n.resolvedLanguage);
  const { noTables, followed, notFollowed, cut, leading, gets, most, unreached, doubles } = findings;
  const endpoint = (one: EndpointSummary) => <EndpointLink endpoint={one} onOpen={onReveal} inherit />;
  const table = (one: EndpointTable) => <TableName table={one} holder={holders.get(one.id)} onOpen={onTable} />;
  const possibly = (number: number) => number > 0 && ` ${t("endpoints.find.possibly", { value: count(number) })}`;
  const examples = <Listed between=", " items={gets.examples.map(endpoint)} />;

  const leads = () => {
    if (followed === 0) return null;
    return (
      <List.Item>
        {t(notFollowed > 0 ? "endpoints.find.leadsFollowed" : "endpoints.find.leads", {
          value: count(leading),
          total: count(followed),
        })}
        {leading < followed && ` ${t("endpoints.find.others")}`}
      </List.Item>
    );
  };

  const writing = () => {
    if (gets.followed === 0) return null;
    const values = { value: count(gets.sure || gets.possibly), total: count(gets.followed) };
    if (gets.sure + gets.possibly === 0) {
      return <List.Item>{t("endpoints.find.getsNone", values)}</List.Item>;
    }
    return (
      <List.Item>
        <Trans
          i18nKey={gets.sure > 0 ? "endpoints.find.gets" : "endpoints.find.getsOnlyPossibly"}
          values={values}
          components={{ list: examples }}
        />
        {gets.sure > 0 && possibly(gets.possibly)}{" "}
        <Anchor component="button" type="button" size="sm" underline="always" onClick={() => onWrites(!writeOnly)}>
          {t(writeOnly ? "endpoints.find.showOthers" : "endpoints.find.showThese")}
        </Anchor>
      </List.Item>
    );
  };

  return (
    <List size="sm" spacing={2} aria-label={t("endpoints.find.label")}>
      {noTables ? (
        <List.Item>{t(tests ? "endpoints.find.noTable" : "endpoints.find.noTableOutsideTests")}</List.Item>
      ) : (
        <>
          {leads()}
          {writing()}
          {most && (
            <List.Item>
              <Trans
                i18nKey={most.others === 0 ? "endpoints.find.most" : "endpoints.find.mostTied"}
                values={{ value: count(most.tables), others: count(most.others) }}
                components={{ name: endpoint(most.endpoint) }}
              />
              {most.others === 0 && possibly(most.possibly)}
            </List.Item>
          )}
          {unreached.length > 0 && (
            <List.Item>
              <Trans
                i18nKey={tests ? "endpoints.find.unreached" : "endpoints.find.unreachedOutsideTests"}
                components={{
                  list: (
                    <Listed between=", " more={unreached.length - NAMED} items={unreached.slice(0, NAMED).map(table)} />
                  ),
                }}
              />{" "}
              {t("endpoints.find.missed")}
            </List.Item>
          )}
        </>
      )}
      {doubles.length > 0 && (
        <List.Item>
          <Trans
            i18nKey="endpoints.find.doubles"
            values={{ value: count(doubles.length) }}
            components={{ name: endpoint(doubles[0]) }}
          />
        </List.Item>
      )}
      {notFollowed > 0 && <List.Item>{t("endpoints.find.notFollowed", { value: count(notFollowed) })}</List.Item>}
      {cut > 0 && !noTables && <List.Item>{t("endpoints.find.cut", { value: count(cut) })}</List.Item>}
    </List>
  );
}
