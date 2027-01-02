import { Alert, Group, Stack, Text } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getEndpointWays, type EndpointLead, type EndpointSummary, type EndpointTable } from "../api/endpoints";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { waysOf, type WayChip, type WayNode } from "../utils/endpoints";
import { formatCount } from "../utils/format";
import { revealHidden } from "../utils/hiddenText";
import { loadErrorMessage } from "../utils/saveError";
import ElementLink from "./ElementLink";
import classes from "./Endpoints.module.css";
import EndpointTableChip from "./EndpointTableChip";
import LoadingBlock from "./LoadingBlock";

interface Named {
  tables: Map<number, EndpointTable>;
  holders: Map<number, string>;
  onOpen: (elementId: number) => void;
  /** A press on a table's name shows its endpoints. */
  onTable: (tableId: number) => void;
}

/** A chip at the end of a way counts the other functions; one of a table that no way is shown to counts them all. */
function Chip({ chip, unshown = false, tables, holders, onTable }: Named & { chip: WayChip; unshown?: boolean }) {
  return (
    <EndpointTableChip
      // Only the ways to listed tables are shown.
      table={tables.get(chip.tableId)!}
      holder={holders.get(chip.tableId)}
      accesses={chip.accesses}
      more={unshown ? 0 : chip.users - 1}
      users={unshown ? chip.users : 0}
      onOpen={onTable}
    />
  );
}

/** How a step is reached where that is not a plain call. */
const HOW = { BELOW: "endpoints.way.below", INSIDE: "endpoints.way.inside" } as const;

/** One function of the ways, with the tables used in it and the functions it goes on to. */
function Step({
  node,
  above,
  lines,
  ...named
}: Named & {
  node: WayNode;
  /** The type of the step before, which is not named again. */
  above: number | undefined;
  /** The lines that alone are followed from the start, on the first step of a route that is registered. */
  lines?: string;
}) {
  const { t } = useTranslation();
  const { step, next, chips } = node;
  const { holderId, holderName } = step;
  const how = step.how === "BELOW" || step.how === "INSIDE" ? t(HOW[step.how]) : undefined;
  const possible = step.possible ? t("endpoints.chip.possible") : undefined;
  const told = [lines, how, possible].filter((word) => word !== undefined);
  return (
    <li data-possible={step.possible || undefined}>
      <div className={classes.step} title={`${revealHidden(step.filePath)}:${step.line}`}>
        <span>
          {holderId !== undefined && holderName !== undefined && holderId !== above && (
            <>
              <span className={classes.holder}>
                <ElementLink element={{ id: holderId, name: holderName }} onOpen={named.onOpen} inherit fw={400} breaks />
              </span>
              .
            </>
          )}
          <ElementLink element={{ id: step.elementId, name: step.name }} onOpen={named.onOpen} inherit fw={400} breaks />
        </span>
        {told.map((word) => (
          <span key={word} className={classes.how}>
            {word}
          </span>
        ))}
        {chips.map((chip) => (
          <Chip key={`${chip.tableId} ${chip.users}`} chip={chip} {...named} />
        ))}
      </div>
      {next.length > 0 && (
        <ul>
          {next.map((one) => (
            <Step key={one.step.step} node={one} above={holderId} {...named} />
          ))}
        </ul>
      )}
    </li>
  );
}

/**
 * The way from an endpoint to each table it leads to, as a tree of the functions on it; where it leads to none, the ways
 * to the nearest types and files it passes. Names and places only, no code.
 */
export default function EndpointWayPanel({
  revisionId,
  endpoint,
  leads,
  ...named
}: Named & {
  revisionId: number;
  endpoint: EndpointSummary;
  /** Of this endpoint. */
  leads: EndpointLead[];
}) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const query = useQuery({
    queryKey: ["revisions", revisionId, "ways", endpoint.id],
    queryFn: () => getEndpointWays(revisionId, endpoint.id),
  });
  useRevisionGone(query.error);
  if (query.error) {
    return (
      <Alert color="red" variant="light">
        {loadErrorMessage(query.error, t)}
      </Alert>
    );
  }
  if (!query.data) return <LoadingBlock mih={80} />;

  const { roots, hidden } = waysOf(query.data.steps, query.data.ends, leads);
  const { line, lineEnd } = endpoint;
  const lines =
    lineEnd === undefined
      ? undefined
      : t("endpoints.way.lines", {
          count: lineEnd - line + 1,
          lines: lineEnd === line ? count(line) : `${count(line)}–${count(lineEnd)}`,
        });
  return (
    <Stack gap="xs">
      {roots.length > 0 && (
        <>
          {leads.length === 0 && <Text size="sm">{t("endpoints.way.nearest")}</Text>}
          <div className={classes.way}>
            <ul aria-label={t("endpoints.way.label", { name: revealHidden(`${endpoint.method} ${endpoint.path}`) })}>
              {roots.map((node) => (
                <Step key={node.step.step} node={node} above={undefined} lines={lines} {...named} />
              ))}
            </ul>
          </div>
        </>
      )}
      {hidden.length > 0 && (
        <Group gap={6}>
          <Text size="sm">{t("endpoints.way.hidden")}</Text>
          {hidden.map((chip) => (
            <Chip key={`${chip.tableId} ${chip.users}`} chip={chip} unshown {...named} />
          ))}
        </Group>
      )}
      {roots.length > 0 && (
        <Text size="xs" c="dimmed">
          {leads.length > 0 && `${t("endpoints.way.each")} `}
          {t("endpoints.way.conditions")}
        </Text>
      )}
    </Stack>
  );
}
