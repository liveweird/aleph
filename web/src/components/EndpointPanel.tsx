import { Group, Stack, Text, Title } from "@mantine/core";
import { Trans, useTranslation } from "react-i18next";
import type { EndpointSummary, EndpointTable } from "../api/endpoints";
import { useEndpointWords } from "../hooks/useEndpointWords";
import { tallyOf, type Leads } from "../utils/endpoints";
import { formatCount } from "../utils/format";
import { ACCESSES } from "../utils/tables";
import ElementLink from "./ElementLink";
import EndpointLink from "./EndpointLink";
import EndpointTableChip from "./EndpointTableChip";
import SourcePlace from "./SourcePlace";

/** As many endpoints of one cell as are told whole; the others are named. */
const TOLD = 3;

const HEADINGS = { READS: "endpoints.panel.canRead", WRITES: "endpoints.panel.canWrite" } as const;

const capitalized = (sentence: string, language: string | undefined) =>
  `${sentence.charAt(0).toLocaleUpperCase(language)}${sentence.slice(1)}.`;

interface Told {
  leads: Leads;
  tables: Map<number, EndpointTable>;
  holders: Map<number, string>;
  modules: Map<number, string>;
  /** Whether the endpoints are in more than one module, which is then told. */
  grouped: boolean;
  onOpen: (elementId: number) => void;
}

/** The file's own name, as the place of an endpoint is written; its link leads to the file, with the whole path. */
function Where({ endpoint, lineEnd, onOpen }: { endpoint: EndpointSummary; lineEnd?: number; onOpen: (id: number) => void }) {
  const { filePath, line, fileId } = endpoint;
  return (
    <Text component="div" size="xs" c="dimmed">
      <SourcePlace
        path={filePath}
        shown={filePath.slice(filePath.lastIndexOf("/") + 1)}
        lineStart={line}
        lineEnd={lineEnd}
        elementId={fileId}
        onOpen={onOpen}
      />
    </Text>
  );
}

/** Where an endpoint is written, and what runs it. */
function Head({ endpoint, modules, grouped, onOpen }: { endpoint: EndpointSummary } & Told) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const module = endpoint.moduleId === undefined ? undefined : modules.get(endpoint.moduleId);
  const name = [endpoint.holderName, endpoint.handlerName].filter((part) => part !== undefined).join(".");
  const handler = <ElementLink element={{ id: endpoint.handlerId, name }} onOpen={onOpen} size="xs" fw={400} />;
  const { line, lineEnd } = endpoint;
  return (
    <Stack gap={2}>
      <Title order={3} size="h5">
        <EndpointLink endpoint={endpoint} onOpen={onOpen} size="md" fw={600} />
      </Title>
      <Where endpoint={endpoint} lineEnd={lineEnd} onOpen={onOpen} />
      {grouped && module !== undefined && (
        <Text size="xs">
          {t("endpoints.panel.module")}{" "}
          <ElementLink element={{ id: endpoint.moduleId!, name: module }} onOpen={onOpen} size="xs" fw={400} />
        </Text>
      )}
      <Text size="xs">
        {lineEnd === undefined ? (
          <Trans i18nKey="endpoints.panel.servedBy" components={{ name: handler }} />
        ) : (
          <Trans
            i18nKey="endpoints.panel.registered"
            count={lineEnd - line + 1}
            values={{ lines: lineEnd === line ? count(line) : `${count(line)}–${count(lineEnd)}` }}
            components={{ name: handler }}
          />
        )}
      </Text>
    </Stack>
  );
}

/** What one endpoint leads to, or why that is not known. */
function Leading({ endpoint, leads, tables, holders, onOpen }: { endpoint: EndpointSummary } & Told) {
  const { t, i18n } = useTranslation();
  const words = useEndpointWords();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  if (!endpoint.followed) return <Text size="sm">{t("endpoints.panel.notFollowed")}</Text>;
  const led = leads.get(endpoint.id) ?? [];
  return (
    <>
      {/* The sentence about the limit is its own, with how far it came. */}
      <Text size="sm">{capitalized(words({ ...tallyOf([endpoint], leads), cut: 0 }, 1), i18n.resolvedLanguage)}</Text>
      {endpoint.cut && <Text size="sm">{t("endpoints.panel.cut", { value: count(endpoint.reached) })}</Text>}
      {led.length === 0 && endpoint.passed > 0 && (
        <Text size="sm">{t("endpoints.panel.passed", { value: count(endpoint.passed) })}</Text>
      )}
      {ACCESSES.map((access) => {
        const found = led.filter((lead) => lead.access === access);
        return (
          found.length > 0 && (
            <Stack key={access} gap={4}>
              <Title order={4} size="h6">
                {t(HEADINGS[access])}
              </Title>
              <Group gap={6}>
                {found.map((lead) => (
                  <EndpointTableChip
                    key={lead.tableId}
                    // Every lead is of a listed table.
                    table={tables.get(lead.tableId)!}
                    holder={holders.get(lead.tableId)}
                    accesses={[lead]}
                    onOpen={onOpen}
                  />
                ))}
              </Group>
            </Stack>
          )
        );
      })}
    </>
  );
}

/**
 * The chosen endpoint, with the others of its method and path under it: where each is written, what runs it and what it
 * leads to. Every name in it is a link, and a plain click on one opens the element's panel.
 */
export default function EndpointPanel({
  endpoints,
  chosen,
  onChoose,
  ...told
}: Told & {
  /** The chosen one first, then those that share its cell. */
  endpoints: EndpointSummary[];
  /** The id in the address, which may name an endpoint that is not listed. */
  chosen: number | undefined;
  onChoose: (endpointId: number) => void;
}) {
  const { t } = useTranslation();
  if (endpoints.length === 0) {
    return (
      <Stack gap="xs">
        <Title order={3} size="h5">
          {t("endpoints.panel.none")}
        </Title>
        <Text size="sm" c="dimmed">
          {t(chosen === undefined ? "endpoints.panel.hint" : "endpoints.panel.notListed")}
        </Text>
      </Stack>
    );
  }
  const rest = endpoints.slice(TOLD);
  return (
    // Keyed by the endpoint: nothing opened for one stays open for the next.
    <Stack key={endpoints[0].id} gap="md">
      {endpoints.slice(0, TOLD).map((endpoint) => (
        <Stack key={endpoint.id} gap="sm">
          <Head endpoint={endpoint} {...told} />
          <Leading endpoint={endpoint} {...told} />
        </Stack>
      ))}
      {rest.length > 0 && (
        <Stack gap={2}>
          <Text size="sm">{t("endpoints.panel.moreHere")}</Text>
          {rest.map((endpoint) => (
            <Group key={endpoint.id} gap="4px 8px">
              <EndpointLink endpoint={endpoint} onOpen={onChoose} size="xs" />
              <Where endpoint={endpoint} onOpen={told.onOpen} />
            </Group>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
