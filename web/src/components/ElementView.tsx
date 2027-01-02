import type { MouseEvent, ReactNode } from "react";
import { Alert, Anchor, Badge, Breadcrumbs, Code, Group, SimpleGrid, Stack, Tabs, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import type { ElementDetail } from "../api/elements";
import type { Revision } from "../api/revisions";
import { useKinds } from "../hooks/useKinds";
import { usePeriod } from "../hooks/usePeriod";
import { endpointPath } from "../utils/endpoints";
import { formatCount } from "../utils/format";
import { CATEGORY_LABELS } from "../utils/graphLabels";
import {
  ABSTRACTNESS_LABELS,
  fileStatusLabel,
  isSettingsKind,
  isTableKind,
  ORIGIN_LABELS,
  VISIBILITY_LABELS,
} from "../utils/indexLabels";
import { isDerived, referencesKnown, usedByFollowed } from "../utils/measures";
import { tablePath } from "../utils/tables";
import CertainCount from "./CertainCount";
import CodeText, { CodeLines } from "./CodeText";
import ElementMeasuresTab from "./ElementMeasuresTab";
import ElementLink from "./ElementLink";
import { Contains, Dependencies, Unresolved, type ListProps } from "./ElementRelations";
import Facts, { type Fact } from "./Facts";
import GraphCategoryGlyph from "./GraphCategoryGlyph";
import QualifiedName from "./QualifiedName";
import SourcePlace from "./SourcePlace";

interface ViewProps {
  element: ElementDetail;
  revision: Revision | undefined;
  revisionId: number;
  /**
   * Given in the panel: what a plain click on another element's name does. Without it this is the element's own page,
   * where a name is followed like any link and the layout is a page's.
   */
  onOpenElement?: (elementId: number) => void;
  /** In the panel: closes it, where a link in it leads to another view. */
  onLeave?: () => void;
}

/**
 * The way to what another page says of this element: who uses a table, what an endpoint leads to. Nothing for an element
 * of any other kind.
 */
function ViewLink({ element, revision, onLeave }: ViewProps) {
  const { t } = useTranslation();
  const { elementKinds } = useKinds();
  const { keep } = usePeriod();
  const kind = elementKinds?.find((one) => one.kind === element.kind);
  if (!revision || !(kind?.table || kind?.endpoint)) return null;
  const path = kind.table ? tablePath : endpointPath;
  const leave = (event: MouseEvent) => {
    // A new tab leaves this view, and its panel, as they are.
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) onLeave?.();
  };
  return (
    <Anchor
      component={RouterLink}
      to={keep(path(revision.repositoryId, revision.id, element.id))}
      size="sm"
      underline="always"
      onClick={leave}
      style={{ alignSelf: "flex-start" }}
    >
      {t(kind.table ? "tables.link" : "endpoints.link")}
    </Anchor>
  );
}

/** The properties that every language answers in the same words, where it answers them. */
function Properties({ element }: { element: ElementDetail }) {
  const { t } = useTranslation();
  const words = [
    element.visibility && t(VISIBILITY_LABELS[element.visibility]),
    element.abstractness && t(ABSTRACTNESS_LABELS[element.abstractness]),
    element.mutable !== undefined && t(element.mutable ? "elements.mutable" : "elements.immutable"),
    element.static !== undefined && t(element.static ? "elements.static" : "elements.instance"),
    element.test && t("graph.node.test"),
    element.external && t("graph.node.external"),
    element.origin !== "WRITTEN" && t(ORIGIN_LABELS[element.origin]),
  ].filter((word): word is string => typeof word === "string");
  return (
    <Group gap={6}>
      <Badge variant="light" color="gray" tt="none" leftSection={<GraphCategoryGlyph category={element.category} size={12} />}>
        {t(CATEGORY_LABELS[element.category])}
      </Badge>
      {words.map((word) => (
        <Badge key={word} variant="outline" color="gray" tt="none">
          {word}
        </Badge>
      ))}
    </Group>
  );
}

/** What the element is: its properties, what is around it, where it is written and what is counted of it. */
function Summary(props: ViewProps) {
  const { element, revision, onOpenElement } = props;
  const page = onOpenElement === undefined;
  const { t, i18n } = useTranslation();
  const { elementKindLabel } = useKinds();
  const bound = revision === undefined ? undefined : revision.dependencies !== undefined;
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  // What the element is written in, where that is not the element itself.
  const file = element.ancestors.find((one) => one.category === "FILE");
  const read = referencesKnown(element);
  // Code uses a table itself, so its page has something else to say than that of an endpoint.
  const derivedHint = isTableKind(element.kind) ? "elements.drawer.derivedTableHint" : "elements.drawer.derivedHint";
  // As `CertainCount`: a number the element has is shown; only nothing needs to know whether it was looked for.
  const own = (value: number) => {
    if (value === 0 && bound === false) return t("indexing.notComputed");
    if (value === 0 && !read) return t("indexing.files.notRead");
    return count(value);
  };

  const facts: Fact[] = [
    { label: t("elements.qualifiedName"), value: <QualifiedName element={element} /> },
    { label: t("elements.kind"), value: elementKindLabel(element.kind), hint: element.kind },
    {
      label: t("elements.drawer.place"),
      value: element.path ? (
        <SourcePlace
          path={element.path}
          lineStart={element.lineStart}
          lineEnd={element.lineEnd}
          elementId={file?.id}
          onOpen={onOpenElement}
        />
      ) : (
        t("elements.drawer.noPlace")
      ),
    },
  ];
  if (element.fileStatus) {
    facts.push({ label: t("indexing.files.status"), value: t(fileStatusLabel(element.fileStatus, isSettingsKind(element.kind))) });
  }
  if (element.modifiers.length > 0) {
    facts.push({
      label: t("elements.drawer.modifiers"),
      value: (
        <Group gap={4} component="span">
          {element.modifiers.map((modifier) => (
            <Code key={modifier}>
              <CodeText text={modifier} />
            </Code>
          ))}
        </Group>
      ),
    });
  }
  if (element.evidence !== undefined) {
    facts.push({ label: t("elements.drawer.evidence"), value: <CodeText text={element.evidence} /> });
  }

  return (
    <Stack gap="md">
      <Properties element={element} />
      <ViewLink {...props} />
      {element.ancestors.length > 0 && (
        <nav aria-label={t("elements.drawer.ancestors")}>
          <Breadcrumbs
            style={{ flexWrap: "wrap", rowGap: 4 }}
            // Mantine keeps each item on one line, so one long name would be wider than the panel.
            styles={{ breadcrumb: { whiteSpace: "normal", overflowWrap: "anywhere", lineHeight: 1.4, textAlign: "start" } }}
          >
            {element.ancestors.map((ancestor) => (
              <ElementLink key={ancestor.id} element={ancestor} onOpen={onOpenElement} size="xs" fw={400} />
            ))}
          </Breadcrumbs>
        </nav>
      )}
      <Facts items={facts} cols={page ? { base: 1, xs: 2, lg: 3 } : { base: 1, sm: 2 }} />
      {element.signature !== undefined && <CodeLines text={element.signature} />}
      {!read && (
        <Alert color="gray" variant="light">
          {t("elements.drawer.referencesMissing")}
        </Alert>
      )}
      <Facts
        cols={page ? { base: 2, sm: 3, lg: 5 } : { base: 2, sm: 3 }}
        items={[
          { label: t("elements.dependsOn"), value: <CertainCount totals={element.dependsOn} computed={bound} read={read} /> },
          {
            label: t("elements.usedBy"),
            value: (
              <CertainCount
                totals={element.usedBy}
                computed={bound}
                read={read}
                followed={usedByFollowed(element)}
              />
            ),
          },
          {
            label: t("elements.unresolved"),
            value: own(element.unresolved),
          },
          { label: t("elements.drawer.references"), value: own(element.references) },
          { label: t("elements.drawer.inside"), value: count(element.size) },
        ]}
      />
      <Text size="xs" c="dimmed">
        {t(isDerived(element) ? derivedHint : "elements.drawer.countsHint")}
      </Text>
    </Stack>
  );
}

/**
 * What an element is connected to, each list read when its tab is opened. In the panel ([inTabs]) what it holds and
 * what was measured are tabs too; on its page they stand in view.
 */
function Relations({ lists, inTabs }: { lists: ListProps; inTabs?: { element: ElementDetail; revision: Revision } }) {
  const { t } = useTranslation();
  return (
    <Tabs defaultValue="dependsOn" keepMounted={false}>
      <Tabs.List>
        <Tabs.Tab value="dependsOn">{t("elements.drawer.dependsOn")}</Tabs.Tab>
        <Tabs.Tab value="usedBy">{t("elements.drawer.usedBy")}</Tabs.Tab>
        <Tabs.Tab value="unresolved">{t("elements.drawer.unresolved")}</Tabs.Tab>
        {inTabs && <Tabs.Tab value="contains">{t("elements.drawer.contains")}</Tabs.Tab>}
        {inTabs && <Tabs.Tab value="measures">{t("measures.tab")}</Tabs.Tab>}
      </Tabs.List>
      <Tabs.Panel value="dependsOn" pt="sm">
        <Dependencies {...lists} direction="OUTGOING" />
      </Tabs.Panel>
      <Tabs.Panel value="usedBy" pt="sm">
        <Dependencies {...lists} direction="INCOMING" />
      </Tabs.Panel>
      <Tabs.Panel value="unresolved" pt="sm">
        <Unresolved {...lists} />
      </Tabs.Panel>
      {inTabs && (
        <>
          <Tabs.Panel value="contains" pt="sm">
            <Contains {...lists} />
          </Tabs.Panel>
          <Tabs.Panel value="measures" pt="sm">
            <ElementMeasuresTab {...inTabs} onOpenElement={lists.onOpenElement} />
          </Tabs.Panel>
        </>
      )}
    </Tabs>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack component="section" gap="sm" aria-label={title}>
      <Title order={3} size="h4">
        {title}
      </Title>
      {children}
    </Stack>
  );
}

/**
 * Everything that is shown of one element, the same in its panel and on its page. The lists need the revision, which
 * says what was computed for it at all.
 */
export default function ElementView(props: ViewProps) {
  const { t } = useTranslation();
  const { element, revision, revisionId, onOpenElement } = props;
  if (!revision) return <Summary {...props} />;
  const lists: ListProps = {
    revisionId,
    elementId: element.id,
    followed: usedByFollowed(element),
    onOpenElement,
    bound: revision.dependencies !== undefined,
    read: referencesKnown(element),
    external: element.external,
  };
  if (onOpenElement) {
    return (
      <>
        <Summary {...props} />
        <Relations lists={lists} inTabs={{ element, revision }} />
      </>
    );
  }
  return (
    <>
      <Summary {...props} />
      {/* One column where two would be too narrow for the tables among the measures. */}
      <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="xl" verticalSpacing="xl">
        <Stack gap="xl" miw={0}>
          <Section title={t("elements.drawer.contains")}>
            <Contains {...lists} />
          </Section>
          <Relations lists={lists} />
        </Stack>
        <Stack miw={0}>
          <Section title={t("measures.tab")}>
            <ElementMeasuresTab element={element} revision={revision} partOrder={4} />
          </Section>
        </Stack>
      </SimpleGrid>
    </>
  );
}
