import { useEffect, useRef } from "react";
import { Alert, Anchor, Badge, Breadcrumbs, Code, Drawer, Group, Stack, Text } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { ElementDetail } from "../api/elements";
import { getElement } from "../api/graph";
import { ApiError } from "../api/http";
import type { Revision } from "../api/revisions";
import { useKinds } from "../hooks/useKinds";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { useRevision } from "../hooks/useRevision";
import { formatCount } from "../utils/format";
import { CATEGORY_LABELS } from "../utils/graphLabels";
import {
  ABSTRACTNESS_LABELS,
  FILE_STATUS_LABELS,
  ORIGIN_LABELS,
  VISIBILITY_LABELS,
} from "../utils/indexLabels";
import { loadErrorMessage } from "../utils/saveError";
import CertainCount from "./CertainCount";
import CodeText, { CodeLines } from "./CodeText";
import ElementDrawerTabs from "./ElementDrawerTabs";
import ElementName from "./ElementName";
import Facts, { type Fact } from "./Facts";
import GraphCategoryGlyph from "./GraphCategoryGlyph";
import LoadingBlock from "./LoadingBlock";
import QualifiedName from "./QualifiedName";
import SourcePlace from "./SourcePlace";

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

function Details({
  element,
  revision,
  onOpenElement,
}: {
  element: ElementDetail;
  revision: Revision | undefined;
  onOpenElement: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const { elementKindLabel } = useKinds();
  const bound = revision === undefined ? undefined : revision.dependencies !== undefined;
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  // Absent for an element that is not written in a file.
  const read = element.referencesRead !== false;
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
        <SourcePlace path={element.path} lineStart={element.lineStart} lineEnd={element.lineEnd} />
      ) : (
        t("elements.drawer.noPlace")
      ),
    },
  ];
  if (element.fileStatus) {
    facts.push({ label: t("indexing.files.status"), value: t(FILE_STATUS_LABELS[element.fileStatus]) });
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
      {element.ancestors.length > 0 && (
        <nav aria-label={t("elements.drawer.ancestors")}>
          <Breadcrumbs
            style={{ flexWrap: "wrap", rowGap: 4 }}
            // Mantine keeps each item on one line, so one long name would be wider than the panel.
            styles={{ breadcrumb: { whiteSpace: "normal", overflowWrap: "anywhere", lineHeight: 1.4, textAlign: "start" } }}
          >
            {element.ancestors.map((ancestor) => (
              <Anchor
                key={ancestor.id}
                component="button"
                type="button"
                size="xs"
                onClick={() => onOpenElement(ancestor.id)}
              >
                <ElementName name={ancestor.name} />
              </Anchor>
            ))}
          </Breadcrumbs>
        </nav>
      )}
      <Facts items={facts} cols={{ base: 1, sm: 2 }} />
      {element.signature !== undefined && <CodeLines text={element.signature} />}
      {!read && (
        <Alert color="gray" variant="light">
          {t("elements.drawer.referencesMissing")}
        </Alert>
      )}
      <Facts
        cols={{ base: 2, sm: 3 }}
        items={[
          { label: t("elements.dependsOn"), value: <CertainCount totals={element.dependsOn} computed={bound} read={read} /> },
          { label: t("elements.usedBy"), value: <CertainCount totals={element.usedBy} computed={bound} /> },
          {
            label: t("elements.unresolved"),
            value: own(element.unresolved),
          },
          { label: t("elements.drawer.references"), value: own(element.references) },
          { label: t("elements.drawer.inside"), value: count(element.size) },
        ]}
      />
      <Text size="xs" c="dimmed">
        {t("elements.drawer.countsHint")}
      </Text>
    </Stack>
  );
}

/**
 * One element: what it is, where it is written, what it depends on and what depends on it. Names inside it lead to other
 * elements through `onOpenElement`; the page decides which one is shown.
 */
export default function ElementDrawer({
  revisionId,
  elementId,
  onClose,
  onOpenElement,
}: {
  revisionId: number;
  elementId: number;
  onClose: () => void;
  onOpenElement: (elementId: number) => void;
}) {
  const { t } = useTranslation();
  const { data, isError, error } = useQuery({
    // The graph page reads an element under the same key.
    queryKey: ["revisions", revisionId, "elements", elementId],
    queryFn: () => getElement(revisionId, elementId),
  });
  const revision = useRevision(revisionId);
  useRevisionGone(error);

  // Following a link removes the control that had the focus, so it goes to the top of the new element.
  const top = useRef<HTMLDivElement>(null);
  const shown = useRef(elementId);
  useEffect(() => {
    if (shown.current !== elementId) top.current?.focus();
    shown.current = elementId;
  }, [elementId]);

  const gone = error instanceof ApiError && error.status === 404;
  return (
    <Drawer
      opened
      onClose={onClose}
      position="right"
      size="min(48rem, 100%)"
      padding="md"
      title={
        <Text component="span" fw={600} style={{ overflowWrap: "anywhere" }}>
          {data ? <ElementName name={data.name} /> : t("elements.drawer.title")}
        </Text>
      }
    >
      <Stack gap="md" ref={top} tabIndex={-1}>
        {isError && (
          <Alert color="red" variant="light">
            {gone ? t("elements.drawer.gone") : loadErrorMessage(error, t)}
          </Alert>
        )}
        {!data && !isError && <LoadingBlock />}
        {data && (
          <>
            <Details element={data} revision={revision.data} onOpenElement={onOpenElement} />
            {revision.data && (
              <ElementDrawerTabs
                key={elementId}
                element={data}
                revision={revision.data}
                revisionId={revisionId}
                elementId={elementId}
                onOpenElement={onOpenElement}
                bound={revision.data.dependencies !== undefined}
                read={data.referencesRead !== false}
              />
            )}
          </>
        )}
      </Stack>
    </Drawer>
  );
}
