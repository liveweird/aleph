import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { Alert, Anchor, Button, Group, Stack, Title } from "@mantine/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { IconLink } from "@tabler/icons-react";
import type { ParseKeys } from "i18next";
import { Trans, useTranslation } from "react-i18next";
import { Link as RouterLink, useHref, useLocation, useNavigate } from "react-router-dom";
import { locateElement, type ElementDetail } from "../api/elements";
import { getElement } from "../api/graph";
import { ApiError } from "../api/http";
import type { RepositoryResponse } from "../api/repositories";
import type { FileStatus } from "../api/revisions";
import CodeText from "../components/CodeText";
import CommitRef from "../components/CommitRef";
import ElementName from "../components/ElementName";
import ElementLink from "../components/ElementLink";
import ElementView from "../components/ElementView";
import IndexStateNotice from "../components/IndexStateNotice";
import LoadingBlock from "../components/LoadingBlock";
import RepositoryFrame from "../components/RepositoryFrame";
import { PlaceLink } from "../components/SourcePlace";
import { useCopyText } from "../hooks/useCopyText";
import { usePeriod } from "../hooks/usePeriod";
import { useRevision } from "../hooks/useRevision";
import { useRevisionAsked } from "../hooks/useRevisionGone";
import { SHOWN_SEARCH, useShownExternal, useShownInAddress } from "../hooks/useShownExternal";
import { formatDateTime } from "../utils/dateTime";
import {
  lastingFragment,
  readElementAddress,
  searchedName,
  type ElementAddress,
  type ElementKey,
} from "../utils/elementAddress";
import { revealHidden } from "../utils/hiddenText";
import { loadErrorMessage } from "../utils/saveError";

type Revision = NonNullable<RepositoryResponse["currentRevision"]>;
/** Which element's heading last had the focus, so that the same one asked again does not take it. */
type Focused = RefObject<string | undefined>;

const locationKey = (revisionId: number, asked: ElementKey | undefined) =>
  ["revisions", revisionId, "locate", asked?.key, asked?.fileKey] as const;

/** One name for an element across revisions. */
const identityOf = ({ key, fileKey }: ElementKey) => `${fileKey ?? ""}\n${key}`;

/**
 * The heading that names what the page is about, and the title of the document with it. It takes the focus when the page
 * comes to be about another thing, since what led there is gone.
 */
function Heading({
  identity,
  focusedRef,
  title,
  children,
}: {
  identity: string;
  focusedRef: Focused;
  /** The name as text, for the title of the document. */
  title: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // The same one again, after a new index, takes the focus back only where nothing else has it.
    if (focusedRef.current !== identity || document.activeElement === document.body) heading.current?.focus();
    focusedRef.current = identity;
  }, [identity, focusedRef]);
  const brand = t("appShell.brand");
  useEffect(() => {
    const before = document.title;
    document.title = `${title} · ${brand}`;
    return () => {
      document.title = before;
    };
  }, [title, brand]);
  return (
    // No outline: the focus only says where reading starts, and nothing here can be operated.
    <Title order={2} ref={heading} tabIndex={-1} style={{ overflowWrap: "anywhere", minWidth: 0, outline: "none" }}>
      {children}
    </Title>
  );
}

/** The heading of a page without an element: the name its address says, which is only ever shown. */
function HintHeading({
  identity,
  focusedRef,
  name,
  otherwise,
}: {
  identity: string;
  focusedRef: Focused;
  name: string | undefined;
  otherwise: string;
}) {
  return (
    <Heading identity={identity} focusedRef={focusedRef} title={name ? revealHidden(name) : otherwise}>
      {name ? <CodeText text={name} /> : otherwise}
    </Heading>
  );
}

/** Why the address shows no element, and the way to the list where one can be looked for. */
function NoElement({
  repositoryId,
  focusedRef,
  name,
  message,
}: {
  repositoryId: number;
  focusedRef: Focused;
  name?: string;
  message: string;
}) {
  const { t } = useTranslation();
  const { keep } = usePeriod();
  return (
    <>
      <HintHeading identity={message} focusedRef={focusedRef} name={name} otherwise={t("elements.page.title")} />
      <Alert color="gray" variant="light">
        {message}
      </Alert>
      <Anchor component={RouterLink} to={keep(`/repositories/${repositoryId}/elements`)} size="sm" underline="always">
        {t("elements.page.openList")}
      </Anchor>
    </>
  );
}

/** Why an element may not be there, by how much of its file was read. */
const GONE_MESSAGES = {
  INDEXED: "elements.page.gone",
  SYNTAX_ERRORS: "elements.page.goneFileInPart",
  SKIPPED: "elements.page.goneFileSkipped",
} as const satisfies Record<FileStatus, ParseKeys>;

/** What the page says of an element its revision does not have under the keys of the address. */
function Gone({
  repositoryId,
  revision,
  address,
  file,
  focusedRef,
}: {
  repositoryId: number;
  revision: Revision;
  address: ElementKey & { name?: string };
  /** The file the element was written in, where the revision still has it. */
  file?: { id: number; name: string };
  focusedRef: Focused;
}) {
  const { t, i18n } = useTranslation();
  const term = searchedName(address);
  const list = `/repositories/${repositoryId}/elements`;
  const { keep } = usePeriod();
  // What was not read of the file may hold the element still, so no cause is named before that is known.
  const read = useQuery({
    // Without the period, which changes nothing of what was read and may be refused. The page of the file reads it
    // under the same key while the whole history is chosen.
    queryKey: ["revisions", revision.id, "elements", file?.id],
    queryFn: () => getElement(revision.id, file!.id),
    enabled: file !== undefined,
  });
  return (
    <>
      <HintHeading
        identity={identityOf(address)}
        focusedRef={focusedRef}
        name={address.name}
        otherwise={t("elements.page.goneTitle")}
      />
      {file && read.isLoading ? (
        <LoadingBlock />
      ) : (
        <Alert color="gray" variant="light" title={address.name ? t("elements.page.goneTitle") : undefined}>
          <Trans
            t={t}
            i18nKey={GONE_MESSAGES[read.data?.fileStatus ?? "INDEXED"]}
            values={{ date: formatDateTime(revision.indexedAt, i18n.resolvedLanguage) }}
            components={{ commit: <CommitRef commit={revision.commit.id} /> }}
          />
        </Alert>
      )}
      {file && (
        // The name is inside a sentence, so it is text there and no `CodeText`.
        <ElementLink element={file} fw={400}>
          {t("elements.page.openFile", { name: revealHidden(file.name) })}
        </ElementLink>
      )}
      <Anchor
        component={RouterLink}
        to={keep(term ? `${list}?${new URLSearchParams({ q: term })}` : list)}
        size="sm"
        underline="always"
      >
        {term ? t("elements.page.search", { name: revealHidden(term) }) : t("elements.page.openList")}
      </Anchor>
    </>
  );
}

/** Copies the lasting address of an element, whatever form the page was opened with. */
function CopyLink({ element }: { element: ElementDetail }) {
  const { t } = useTranslation();
  const copy = useCopyText(t("elements.page.linkCopied"));
  const [shown] = useShownExternal();
  const href = useHref({ search: shown ? SHOWN_SEARCH : "", hash: lastingFragment(element) });
  if (!copy) return null;
  return (
    <Button
      variant="default"
      leftSection={<IconLink size={16} aria-hidden="true" />}
      onClick={() => copy(new URL(href, window.location.origin).href)}
    >
      {t("elements.page.copyLink")}
    </Button>
  );
}

/**
 * The element an address names, read from the current revision and no other: the source links of the page lead to that
 * revision's commit. When another revision comes, the lasting address is looked up in it.
 */
function Found({
  repositoryId,
  revision,
  address,
  focusedRef,
}: {
  repositoryId: number;
  revision: Revision;
  address: Exclude<ElementAddress, { form: "malformed" }>;
  focusedRef: Focused;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // Here and first, not in the page around: an element that is read already is rewritten to its lasting address at once,
  // and that move has to hold over this one.
  useShownInAddress();
  const asked = address.form === "lasting" ? address : undefined;
  const located = useQuery({
    queryKey: locationKey(revision.id, asked),
    queryFn: () => locateElement(revision.id, { key: asked!.key, fileKey: asked!.fileKey }),
    enabled: asked !== undefined,
  });
  // An id means something in the revision it was read from, and nothing in any other.
  const stale = address.form === "id" && address.revisionId !== revision.id;
  const askedId = address.form === "id" && !stale ? address.elementId : undefined;
  const elementId = asked ? located.data?.element?.id : askedId;
  const { query, key } = usePeriod();
  const detail = useQuery({
    // The panel reads an element under the same key.
    queryKey: ["revisions", revision.id, "elements", elementId, ...key],
    queryFn: () => getElement(revision.id, elementId!, query),
    enabled: elementId !== undefined,
    // The page stays while another period of the same element is read.
    placeholderData: (previous, before) =>
      before?.queryKey[1] === revision.id && before.queryKey[3] === elementId ? previous : undefined,
  });
  const computed = useRevision(revision.id);
  const error = located.error ?? detail.error;
  const status = error instanceof ApiError ? error.status : undefined;
  // The repository that was read before may be behind the link, and a 404 may mean that the revision was replaced.
  const confirmed = useRevisionAsked(
    repositoryId,
    stale ? `${address.revisionId}/${address.elementId}` : status === 404 ? error : undefined,
  );

  // The address of a link within Aleph gives way to the one that lasts, in its place in the history.
  const element = detail.data;
  useEffect(() => {
    if (!element || element.id !== askedId) return;
    const { id, name, qualifiedName, kind, category, external } = element;
    queryClient.setQueryData(locationKey(revision.id, element), {
      element: { id, name, qualifiedName, kind, category, external },
    });
    void navigate({ search: "", hash: lastingFragment(element) }, { replace: true });
  }, [element, askedId, revision.id, queryClient, navigate]);

  const told = (message: string) => (
    <NoElement repositoryId={repositoryId} focusedRef={focusedRef} name={asked?.name} message={message} />
  );

  if (stale) return confirmed ? told(t("elements.page.staleLink")) : <LoadingBlock />;
  if (asked && located.data && !located.data.element) {
    return (
      <Gone
        repositoryId={repositoryId}
        revision={revision}
        address={asked}
        file={located.data.file}
        focusedRef={focusedRef}
      />
    );
  }
  if (!element) {
    if (!error || (status === 404 && !confirmed)) return <LoadingBlock />;
    // The server holds the keys to their limits.
    // Of the element itself a 400 is about the period.
    if (status === 400 && asked && located.error) return told(t("elements.page.badAddress"));
    if (status === 404 && !asked) return told(t("elements.page.noSuchId"));
    return (
      <Alert color="red" variant="light">
        {loadErrorMessage(error, t)}
      </Alert>
    );
  }

  return (
    // Another element, or the same one of another revision, starts its lists anew.
    <Stack key={`${revision.id}:${element.id}`} gap="md">
      <Group justify="space-between" wrap="wrap" gap="sm">
        <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
          <Heading
            identity={identityOf(element)}
            focusedRef={focusedRef}
            title={element.name ? revealHidden(element.name) : t("elements.unnamed")}
          >
            <ElementName name={element.name} />
          </Heading>
          {element.path !== undefined && !element.external && (
            <PlaceLink path={element.path} lineStart={element.lineStart} lineEnd={element.lineEnd} />
          )}
        </Group>
        <CopyLink element={element} />
      </Group>
      <ElementView element={element} revision={computed.data} revisionId={revision.id} />
    </Stack>
  );
}

/** What the address asks for, or why it cannot be shown. */
function Subject({ repository }: { repository: RepositoryResponse }) {
  const { t } = useTranslation();
  const { search, hash } = useLocation();
  const focusedRef = useRef<string>(undefined);
  const address = readElementAddress(search, hash);
  const revision = repository.currentRevision;
  const told = (message: string, name?: string) => (
    <NoElement repositoryId={repository.id} focusedRef={focusedRef} name={name} message={message} />
  );
  if (address.form === "malformed") return told(t("elements.page.badAddress"));
  if (!revision) return told(t("elements.page.noIndex"), address.form === "lasting" ? address.name : undefined);
  return <Found repositoryId={repository.id} revision={revision} address={address} focusedRef={focusedRef} />;
}

/** One element of a repository's current revision, on a page with an address of its own. */
export default function RepositoryElement() {
  return (
    <RepositoryFrame titled={false}>
      {(repository) => (
        <Stack gap="md">
          <IndexStateNotice repository={repository} />
          <Subject key={repository.id} repository={repository} />
        </Stack>
      )}
    </RepositoryFrame>
  );
}
