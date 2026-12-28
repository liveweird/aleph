import { Anchor, Code, Group, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import {
  listElementDependencies,
  listElements,
  listUnresolvedReferences,
  type ElementDependency,
  type ElementSummary,
  type UnresolvedReference,
} from "../api/elements";
import { useKinds } from "../hooks/useKinds";
import { formatCount } from "../utils/format";
import { UNRESOLVED_LABELS } from "../utils/indexLabels";
import CertainCount from "./CertainCount";
import CertaintyBadge from "./CertaintyBadge";
import CodeText from "./CodeText";
import ElementLink from "./ElementLink";
import ElementName from "./ElementName";
import NotComputed from "./NotComputed";
import PagedList from "./PagedList";
import QualifiedName from "./QualifiedName";
import SourcePlace, { PlaceLink } from "./SourcePlace";

export interface ListProps {
  revisionId: number;
  elementId: number;
  onOpenElement: (elementId: number) => void;
  /** Whether names were bound for this revision; without that there is nothing to count, which is not none. */
  bound: boolean;
  /** False where the references of the element's file were not read: a list with nothing in it is then not none. */
  read: boolean;
}

export function Dependencies({ revisionId, elementId, onOpenElement, bound, read, direction }: ListProps & { direction: "OUTGOING" | "INCOMING" }) {
  const { t, i18n } = useTranslation();
  const { elementKindLabel, dependencyKindLabel } = useKinds();
  if (!bound) return <NotComputed>{t("elements.drawer.dependenciesNotComputed")}</NotComputed>;
  const outgoing = direction === "OUTGOING";
  // What uses it is written in other places, so only its own side is unknown when its file's references were not read.
  const nothingOutgoing = read ? "elements.drawer.dependsOnNothing" : "elements.drawer.referencesNotRead";
  return (
    <PagedList<ElementDependency>
      label={t(outgoing ? "elements.drawer.dependsOn" : "elements.drawer.usedBy")}
      queryKey={["element-dependencies", revisionId, elementId, direction]}
      load={(page, pageSize) =>
        listElementDependencies(revisionId, elementId, { direction, page, pageSize, sort: "-count" })
      }
      emptyLabel={t(outgoing ? nothingOutgoing : "elements.drawer.usedByNothing")}
      itemKey={(row) => row.element.id}
    >
      {(row) => (
        <Stack gap={2}>
          <Group gap="xs" align="baseline">
            <ElementLink name={row.element.name} onOpen={() => onOpenElement(row.element.id)} />
            <Text size="xs" c="dimmed">
              {elementKindLabel(row.element.kind)}
            </Text>
          </Group>
          <Text size="xs" c="dimmed">
            <QualifiedName element={row.element} />
          </Text>
          <Group gap="md">
            {row.counts.map((entry) => (
              <Group key={`${entry.kind} ${entry.certainty}`} gap={4} wrap="nowrap">
                <Text size="xs">
                  {t("elements.drawer.kindCount", {
                    kind: dependencyKindLabel(entry.kind),
                    value: formatCount(entry.count, i18n.resolvedLanguage),
                  })}
                </Text>
                <CertaintyBadge certainty={entry.certainty} />
              </Group>
            ))}
          </Group>
        </Stack>
      )}
    </PagedList>
  );
}

export function Unresolved({ revisionId, elementId, onOpenElement, bound, read }: ListProps) {
  const { t, i18n } = useTranslation();
  const { dependencyKindLabel } = useKinds();
  if (!bound) return <NotComputed>{t("elements.drawer.dependenciesNotComputed")}</NotComputed>;
  return (
    <PagedList<UnresolvedReference>
      label={t("elements.drawer.unresolved")}
      queryKey={["unresolved", revisionId, elementId]}
      load={(page, pageSize) =>
        listUnresolvedReferences(revisionId, { sourceId: elementId, page, pageSize, sort: "-count" })
      }
      emptyLabel={t(read ? "elements.drawer.nothingUnresolved" : "elements.drawer.referencesNotRead")}
      itemKey={(row) => row.id}
    >
      {(row) => (
        <Stack gap={2}>
          <Group gap="xs" align="baseline">
            <Code>
              <CodeText text={row.name} />
            </Code>
            <Text size="xs">
              {t("elements.drawer.kindCount", {
                kind: dependencyKindLabel(row.kind),
                value: formatCount(row.count, i18n.resolvedLanguage),
              })}
            </Text>
          </Group>
          <Text size="xs" c="dimmed">
            {t(UNRESOLVED_LABELS[row.reason])}
          </Text>
          {row.source.id !== elementId && (
            <Group gap={4} align="baseline">
              <Text size="xs" c="dimmed">
                {t("elements.drawer.writtenIn")}
              </Text>
              <ElementLink name={row.source.name} onOpen={() => onOpenElement(row.source.id)} />
            </Group>
          )}
          <Text size="xs">
            <SourcePlace path={row.path} lineStart={row.line} />
          </Text>
        </Stack>
      )}
    </PagedList>
  );
}

/**
 * The direct children of an element. With `hrefOf` a child's name is a link to its page; without it the name opens the
 * child where the list is. A file among them has its way into the source control beside it.
 */
export function Contains({
  revisionId,
  elementId,
  onOpenElement,
  bound,
  read,
  hrefOf,
}: ListProps & { hrefOf?: (elementId: number) => string }) {
  const { t } = useTranslation();
  const { elementKindLabel } = useKinds();
  return (
    <PagedList<ElementSummary>
      label={t("elements.drawer.contains")}
      queryKey={["elements", revisionId, "inside", elementId]}
      load={(page, pageSize) => listElements(revisionId, { parentId: elementId, page, pageSize, sort: "name" })}
      emptyLabel={t("elements.drawer.containsNothing")}
      itemKey={(row) => row.id}
    >
      {(row) => (
        <Stack gap={2}>
          <Group gap="xs" align="baseline">
            {hrefOf ? (
              <Anchor component={RouterLink} to={hrefOf(row.id)} size="sm" fw={500} maw="100%">
                <ElementName name={row.name} />
              </Anchor>
            ) : (
              <ElementLink name={row.name} onOpen={() => onOpenElement(row.id)} />
            )}
            <Text size="xs" c="dimmed">
              {elementKindLabel(row.kind)}
            </Text>
            {row.category === "FILE" && !row.external && row.path !== undefined && <PlaceLink path={row.path} />}
          </Group>
          <Group gap="md">
            <Text size="xs">
              {t("elements.usedBy")}: <CertainCount totals={row.usedBy} computed={bound} />
            </Text>
            <Text size="xs">
              {t("elements.dependsOn")}: <CertainCount totals={row.dependsOn} computed={bound} read={read} />
            </Text>
          </Group>
        </Stack>
      )}
    </PagedList>
  );
}
