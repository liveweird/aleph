import { Code, Group, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import {
  listElementDependencies,
  listElements,
  listUnresolvedReferences,
  type ElementDependency,
  type ElementDependencyPage,
  type ElementSummary,
  type UnresolvedReference,
} from "../api/elements";
import { useKinds } from "../hooks/useKinds";
import { useShownExternal } from "../hooks/useShownExternal";
import { formatCount } from "../utils/format";
import { UNRESOLVED_LABELS } from "../utils/indexLabels";
import { referencesKnown, usedByFollowed } from "../utils/measures";
import CertainCount from "./CertainCount";
import CertaintyBadge from "./CertaintyBadge";
import CodeText from "./CodeText";
import ElementLink from "./ElementLink";
import NotComputed from "./NotComputed";
import PagedList from "./PagedList";
import QualifiedName from "./QualifiedName";
import ShownSwitch from "./ShownSwitch";
import SourcePlace, { PlaceLink } from "./SourcePlace";

export interface ListProps {
  revisionId: number;
  elementId: number;
  /** False where who uses the element is followed only in part: a list with nothing in it is then not none. */
  followed: boolean;
  /** What a plain click on a name does in the panel; on the element's page a name is followed (`ElementLink`). */
  onOpenElement?: (elementId: number) => void;
  /** Whether names were bound for this revision; without that there is nothing to count, which is not none. */
  bound: boolean;
  /** False where the references written in the element were not read: a list with nothing in it is then not none. */
  read: boolean;
  /** Whether the element is declared outside the repository. */
  external: boolean;
}

export function Dependencies({
  revisionId,
  elementId,
  followed,
  onOpenElement,
  bound,
  read,
  external,
  direction,
}: ListProps & { direction: "OUTGOING" | "INCOMING" }) {
  const { t, i18n } = useTranslation();
  const { elementKindLabel, dependencyKindLabel } = useKinds();
  const [shown, setShown] = useShownExternal();
  if (!bound) return <NotComputed>{t("elements.drawer.dependenciesNotComputed")}</NotComputed>;
  const outgoing = direction === "OUTGOING";
  // Only what an element depends on can be a library, and of a library's element the whole page is about one.
  const choosable = outgoing && !external;
  const libraries = (found: ElementDependencyPage | undefined) => (
    <ShownSwitch
      label={t("graph.filter.external")}
      checked={shown}
      onChange={setShown}
      leftOut={
        !shown && found && found.leftOut.external > 0
          ? t("elements.drawer.leftOut", { value: formatCount(found.leftOut.external, i18n.resolvedLanguage) })
          : undefined
      }
    />
  );
  const nothingOutgoing = read ? "elements.drawer.dependsOnNothing" : "elements.drawer.referencesNotRead";
  // What uses it is mostly written in files of the same language, whose references were then often not read either.
  const nothingFound = followed ? "elements.drawer.usedByNothing" : "elements.drawer.usedByNoneFound";
  const nothingIncoming = read ? nothingFound : "elements.drawer.usedByNotKnown";
  return (
    <PagedList<ElementDependency, ElementDependencyPage>
      label={t(outgoing ? "elements.drawer.dependsOn" : "elements.drawer.usedBy")}
      queryKey={["element-dependencies", revisionId, elementId, direction, ...(choosable ? [shown] : [])]}
      load={(page, pageSize) =>
        listElementDependencies(revisionId, elementId, {
          direction,
          page,
          pageSize,
          sort: "-count",
          external: choosable && !shown ? false : undefined,
        })
      }
      header={choosable ? libraries : undefined}
      emptyLabel={(found) => {
        // Where libraries were left out of an empty list, there is a dependency on something outside the element.
        if (read && found.leftOut.external > 0) return t("elements.drawer.dependsOnNothingOwn");
        return t(outgoing ? nothingOutgoing : nothingIncoming);
      }}
      itemKey={(row) => row.element.id}
    >
      {(row) => (
        <Stack gap={2}>
          <Group gap="xs" align="baseline">
            <ElementLink element={row.element} onOpen={onOpenElement} />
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
              <ElementLink element={row.source} onOpen={onOpenElement} />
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

/** The direct children of an element. A file among them has its way into the source control beside it. */
export function Contains({ revisionId, elementId, onOpenElement, bound }: ListProps) {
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
            <ElementLink element={row} onOpen={onOpenElement} />
            <Text size="xs" c="dimmed">
              {elementKindLabel(row.kind)}
            </Text>
            {row.category === "FILE" && !row.external && row.path !== undefined && <PlaceLink path={row.path} />}
          </Group>
          <Group gap="md">
            <Text size="xs">
              {t("elements.usedBy")}:{" "}
              <CertainCount
                totals={row.usedBy}
                computed={bound}
                read={referencesKnown(row)}
                followed={usedByFollowed(row)}
              />
            </Text>
            <Text size="xs">
              {t("elements.dependsOn")}: <CertainCount totals={row.dependsOn} computed={bound} read={referencesKnown(row)} />
            </Text>
          </Group>
        </Stack>
      )}
    </PagedList>
  );
}
