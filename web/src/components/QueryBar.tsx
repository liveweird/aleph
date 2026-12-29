import { Fragment, lazy, Suspense, useId, useMemo, useState } from "react";
import { Button, Group, Menu, Stack, Text } from "@mantine/core";
import { IconArrowRight, IconChevronDown, IconPlayerPlay, IconX } from "@tabler/icons-react";
import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useKinds } from "../hooks/useKinds";
import { usePeriod } from "../hooks/usePeriod";
import { useQueryCheck } from "../hooks/useQueryCheck";
import { revealHidden } from "../utils/hiddenText";
import { MAX_QUERY_LENGTH } from "../utils/queryCaps";
import { QUERY_EXAMPLES } from "../utils/queryExamples";
import { findingParts, type FindingPart } from "../utils/queryFindings";
import CodeText from "./CodeText";
import LoadingBlock from "./LoadingBlock";

// CodeMirror is a large part of the app and only an open bar needs it.
const QueryEditor = lazy(() => import("./QueryEditor"));

/** The key that "Mod" is in the editor's Mod+Enter. */
const modKey = () => (/Mac/.test(navigator.platform) ? "⌘" : "Ctrl");

const written = (parts: FindingPart[]) =>
  parts.map((part) => (typeof part === "string" ? part : revealHidden(part.word))).join("");

/**
 * Where a query is written and run: the editor, Run, Clear, the examples and, under them, what is wrong with the text.
 * A blank text run clears the query, which the caller does.
 */
export default function QueryBar({
  draft,
  onDraft,
  onRun,
  onClear,
  applied,
  waiting,
  focusRequest,
  other,
}: {
  draft: string;
  onDraft: (text: string) => void;
  onRun: () => void;
  onClear: () => void;
  /** Whether a query is applied, which Clear then takes away even from an empty editor. */
  applied: boolean;
  /** Whether the user's query time is used up, so that running has to wait. */
  waiting: boolean;
  /** A new object each time the editor is to take the focus, also as it appears. */
  focusRequest?: object;
  /** Where the applied query is asked on the other page, and what the link to it says. */
  other?: { to: string; words: ParseKeys };
}) {
  const { t, i18n } = useTranslation();
  const hintId = useId();
  const { elementKinds, dependencyKinds } = useKinds();
  const { period } = usePeriod();
  const { findings, failed } = useQueryCheck(draft);
  // What the editor is asked to do with the focus: each request is a new object.
  const [focus, setFocus] = useState<{ part?: string } | undefined>(focusRequest && {});
  const [taken, setTaken] = useState(focusRequest);
  if (focusRequest && focusRequest !== taken) {
    setTaken(focusRequest);
    setFocus({});
  }
  // The menu gives the focus back to its button, but not where an example sends it into the editor.
  const [returnFocus, setReturnFocus] = useState(true);
  const vocabulary = useMemo(
    () => ({ elementKinds: elementKinds ?? [], dependencyKinds: dependencyKinds ?? [] }),
    [elementKinds, dependencyKinds],
  );
  const worded = useMemo(
    () => findings.map((finding) => ({ finding, parts: findingParts(t, finding, i18n.resolvedLanguage) })),
    [findings, t, i18n.resolvedLanguage],
  );
  const markers = useMemo(
    () => worded.map(({ finding, parts }) => ({ ...finding, message: written(parts) })),
    [worded],
  );
  // A longer text would be refused, and an address holding it is no query.
  const blocked = waiting || draft.length > MAX_QUERY_LENGTH;
  const run = () => {
    if (!blocked) onRun();
  };
  const examples = QUERY_EXAMPLES.filter(
    (example) => !example.kind || vocabulary.elementKinds.some((one) => one.kind === example.kind),
  );

  return (
    <Stack gap="xs">
      <Suspense fallback={<LoadingBlock py="xs" />}>
        <QueryEditor
          value={draft}
          onChange={onDraft}
          onRun={run}
          markers={markers}
          vocabulary={vocabulary}
          describedBy={hintId}
          focus={focus}
        />
      </Suspense>
      <Group gap="xs">
        <Button size="xs" leftSection={<IconPlayerPlay size={14} />} onClick={run} disabled={blocked}>
          {t("query.run")}
        </Button>
        <Button
          size="xs"
          variant="default"
          leftSection={<IconX size={14} />}
          onClick={onClear}
          disabled={draft === "" && !applied}
        >
          {t("query.clear")}
        </Button>
        <Menu
          position="bottom-start"
          shadow="md"
          width="min(460px, calc(100vw - 32px))"
          returnFocus={returnFocus}
          onOpen={() => setReturnFocus(true)}
        >
          <Menu.Target>
            <Button size="xs" variant="default" rightSection={<IconChevronDown size={14} />}>
              {t("query.examples")}
            </Button>
          </Menu.Target>
          <Menu.Dropdown>
            {examples.map((example) => (
              <Menu.Item
                key={example.label}
                onClick={() => {
                  onDraft(example.query);
                  if (example.part === undefined) return;
                  setReturnFocus(false);
                  setFocus({ part: example.part });
                }}
              >
                <Text size="sm">{t(example.label)}</Text>
                <Text size="xs" c="dimmed" ff="monospace">
                  {example.query}
                </Text>
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
        {other && (
          <Button size="xs" variant="subtle" component={Link} to={other.to} rightSection={<IconArrowRight size={14} />}>
            {t(other.words)}
          </Button>
        )}
        <Text id={hintId} size="xs" c="dimmed" ml="auto">
          {t("query.keys", { key: modKey() })}
        </Text>
      </Group>
      {period && (
        <Text size="xs" c="dimmed">
          {t("period.query")}
        </Text>
      )}
      {/* There before anything is in it, so that what comes is announced. */}
      <div role="status">
        {worded.length > 0 && (
          <Stack gap={2} role="list" aria-label={t("query.findings")}>
            {worded.map(({ finding, parts }, index) => (
              // Findings have no id, and the list is made anew by each check.
              <Text key={index} role="listitem" size="sm" c="var(--mantine-color-error)">
                {t("query.position", { line: finding.line, column: finding.column })}{" "}
                {parts.map((part, at) => (
                  <Fragment key={at}>{typeof part === "string" ? part : <CodeText text={part.word} />}</Fragment>
                ))}
              </Text>
            ))}
          </Stack>
        )}
        {failed && (
          <Text size="sm" c="var(--mantine-color-error)">
            {t("query.checkFailed")}
          </Text>
        )}
      </div>
    </Stack>
  );
}
