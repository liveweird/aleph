import { useEffect, useRef } from "react";
import { Alert, Anchor, Drawer, Group, Stack, Text } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import { getElement } from "../api/graph";
import { ApiError } from "../api/http";
import { useRevisionGone } from "../hooks/useRevisionGone";
import { useRevision } from "../hooks/useRevision";
import { usePeriod } from "../hooks/usePeriod";
import { elementPagePath } from "../utils/elementAddress";
import { loadErrorMessage } from "../utils/saveError";
import ElementName from "./ElementName";
import ElementView from "./ElementView";
import LoadingBlock from "./LoadingBlock";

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
  const { query, key, keep } = usePeriod();
  const { data, isError, error } = useQuery({
    // The graph page reads an element under the same key, while the whole history is counted.
    queryKey: ["revisions", revisionId, "elements", elementId, ...key],
    queryFn: () => getElement(revisionId, elementId, query),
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
    // Put together by hand, so that the link to the page stands beside the title and is no part of the dialog's name.
    <Drawer.Root opened onClose={onClose} position="right" size="min(48rem, 100%)" padding="md">
      <Drawer.Overlay />
      <Drawer.Content>
        <Drawer.Header>
          <Group gap="sm" align="baseline" style={{ minWidth: 0 }}>
            <Drawer.Title>
              <Text component="span" fw={600} style={{ overflowWrap: "anywhere" }}>
                {data ? <ElementName name={data.name} /> : t("elements.drawer.title")}
              </Text>
            </Drawer.Title>
            {data && revision.data && (
              <Anchor
                component={RouterLink}
                to={keep(elementPagePath(revision.data.repositoryId, revisionId, elementId))}
                size="sm"
                underline="always"
              >
                {t("elements.page.open")}
              </Anchor>
            )}
          </Group>
          {/* What the panel opens on, so that Enter closes it rather than leaves the page. */}
          <Drawer.CloseButton data-autofocus />
        </Drawer.Header>
        <Drawer.Body>
          <Stack gap="md" ref={top} tabIndex={-1}>
            {isError && (
              <Alert color="red" variant="light">
                {gone ? t("elements.drawer.gone") : loadErrorMessage(error, t)}
              </Alert>
            )}
            {!data && !isError && <LoadingBlock />}
            {data && (
              <ElementView
                key={elementId}
                element={data}
                revision={revision.data}
                revisionId={revisionId}
                onOpenElement={onOpenElement}
                onLeave={onClose}
              />
            )}
          </Stack>
        </Drawer.Body>
      </Drawer.Content>
    </Drawer.Root>
  );
}
