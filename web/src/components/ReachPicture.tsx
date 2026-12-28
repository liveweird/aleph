import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Box, Button, Group, Text, UnstyledButton } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { useTranslation } from "react-i18next";
import type { ElementReach } from "../api/codeMap";
import { isArrow, nextPlace } from "../utils/codeMapLayout";
import { formatCount } from "../utils/format";
import { revealHidden } from "../utils/hiddenText";
import { layoutReach, MEMBERS_AT_ONCE } from "../utils/reachLayout";
import classes from "./ReachPicture.module.css";
import ElementLink from "./ElementLink";
import { PlaceLink } from "./SourcePlace";

const at = ({ x, y, width, height }: { x: number; y: number; width: number; height: number }) => ({
  left: x,
  top: y,
  width,
  height,
});

/** One thing that can be chosen: a function of the file, a file it reached, or the row of the folded ones. */
interface Place {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** The element behind it; none for the folded row. */
  id?: number;
  /** Where it is written; none for the folded row. */
  path?: string;
  line?: number;
  name: string;
  number: string;
  words: string;
}

/**
 * The functions and values of a file in the middle and the files their changes reached on both sides. Pointing at one
 * shows its own lines, and choosing it keeps them. It is one stop for the Tab key; the arrow keys move inside it.
 */
export default function ReachPicture({
  name,
  path,
  reach,
  onOpen,
}: {
  /** The file whose changes these are, and its path. */
  name: string;
  path: string;
  reach: ElementReach;
  onOpen: (elementId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const { ref, width } = useElementSize<HTMLDivElement>();
  const [all, setAll] = useState(false);
  const picture = useMemo(() => layoutReach(reach, width, all), [reach, width, all]);
  const [pointed, setPointed] = useState<string>();
  const [kept, setKept] = useState<string>();
  const [stop, setStop] = useState<string>();

  const places: Place[] = [
    ...picture.members.map(({ member, label, files, direct, ...rect }) => ({
      ...rect,
      id: member.id,
      path,
      line: member.line,
      name: revealHidden(label),
      number: `${member.changes === undefined ? "–" : count(member.changes)} → ${count(files)}`,
      words: t("reach.member", {
        name: revealHidden(member.owner === undefined ? member.name : `${member.owner}.${member.name}`),
        line: member.line ?? "–",
        changes: member.changes === undefined ? t("measures.notMeasured") : count(member.changes),
        files: count(files),
        direct: count(direct),
      }),
    })),
    ...(picture.rest
      ? [{ ...picture.rest, name: t("reach.rest", { value: count(picture.rest.count) }), number: "", words: t("reach.rest", { value: count(picture.rest.count) }) }]
      : []),
    ...picture.files.map(({ file, ...rect }) => ({
      ...rect,
      id: file.id,
      path: file.path,
      name: revealHidden(file.name),
      number: count(file.changes),
      words: t("reach.reached", { path: revealHidden(file.path), changes: count(file.changes) }),
    })),
  ];
  // A button that went away with a fold or an unfold says neither that the pointer left it nor that it lost the focus.
  const there = (key: string | undefined) => (places.some((place) => place.key === key) ? key : undefined);
  const chosen = there(kept) ?? there(pointed);
  const near = new Set([chosen]);
  for (const line of picture.lines) {
    if (line.from === chosen) near.add(line.to);
    if (line.to === chosen) near.add(line.from);
  }
  const keptPlace = places.find((place) => place.key === kept);
  const tabStop = places.find((place) => place.key === stop) ?? places.at(0);

  const root = useRef<HTMLDivElement>(null);
  const focusOn = (key: string) => root.current!.querySelector<HTMLElement>(`[data-place="${key}"]`)?.focus();
  const press = (key: string) => {
    if (key !== picture.rest?.key) {
      setKept(kept === key ? undefined : key);
      return;
    }
    // The row is gone: the first of those it stood for takes its place.
    flushSync(() => setAll(true));
    root.current!.querySelectorAll<HTMLElement>('[data-place^="m"]')[MEMBERS_AT_ONCE].focus();
  };
  // Both buttons take themselves away, so the focus goes where the reader was.
  const fold = () => {
    flushSync(() => {
      setAll(false);
      setKept(undefined);
    });
    focusOn("rest");
  };
  const release = () => {
    const from = kept!;
    setKept(undefined);
    focusOn(from);
  };
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") setKept(undefined);
    if (!isArrow(event.key) || !tabStop) return;
    event.preventDefault();
    const next = nextPlace(tabStop, event.key, places);
    if (next) focusOn(next.key);
  };

  let told: ReactNode = places.find((place) => place.key === chosen)?.words;
  told ??= t("reach.legend");
  return (
    <Box ref={ref} style={{ overflowX: "auto" }} pos="relative">
      <Group mih={44} gap="xs" mb="xs">
        <Text size="xs" c={chosen ? undefined : "dimmed"} flex={1} miw={200}>
          {told}
        </Text>
        {keptPlace?.id !== undefined && (
          <>
            <ElementLink element={{ id: keptPlace.id, name: keptPlace.name }} onOpen={onOpen} size="xs">
              {t("reach.open", { name: keptPlace.name })}
            </ElementLink>
            <PlaceLink path={keptPlace.path!} lineStart={keptPlace.line} />
            <Button size="compact-xs" variant="subtle" color="gray" onClick={release}>
              {t("reach.release")}
            </Button>
          </>
        )}
        {all && reach.members.length > MEMBERS_AT_ONCE + 1 && (
          <Button size="compact-xs" variant="default" onClick={fold}>
            {t("reach.fewer")}
          </Button>
        )}
      </Group>
      <Box
        ref={root}
        className={classes.picture}
        data-chosen={chosen === undefined ? undefined : true}
        style={{ width: picture.width, height: picture.height }}
        role="group"
        aria-label={t("reach.picture", { name: revealHidden(name) })}
        onKeyDown={move}
      >
        <svg className={classes.lines} width={picture.width} height={picture.height} aria-hidden="true">
          {picture.lines.map((line) => (
            <path
              key={`${line.from} ${line.to}`}
              className={classes.line}
              d={line.path}
              strokeWidth={line.width}
              data-direct={line.direct}
              data-on={(chosen !== undefined && (line.from === chosen || line.to === chosen)) || undefined}
            />
          ))}
        </svg>
        {picture.frames.map((frame) => (
          <div key={frame.key} className={`${classes.frame} ${classes.frameName}`} style={at(frame)}>
            {revealHidden(frame.label)}
          </div>
        ))}
        <div className={`${classes.frame} ${classes.centre} ${classes.centreName}`} style={at(picture.centre)}>
          <Text span size="sm" fw={600} className={classes.name} lh="inherit">
            {revealHidden(name)}
          </Text>
          <Text span size="xs" c="dimmed" lh="inherit">
            {t("reach.centre")}
          </Text>
        </div>
        {places.map((place) => (
          <UnstyledButton
            key={place.key}
            className={classes.place}
            style={at(place)}
            data-place={place.key}
            data-on={place.key === chosen || undefined}
            data-off={(chosen !== undefined && !near.has(place.key)) || undefined}
            // Begins with what is seen, so that a voice command naming it finds it (WCAG 2.5.3).
            aria-label={place.id === undefined ? place.words : `${place.name} ${place.number}. ${place.words}`}
            aria-pressed={place.id === undefined ? undefined : place.key === kept}
            tabIndex={place.key === tabStop?.key ? 0 : -1}
            onClick={() => press(place.key)}
            onMouseEnter={() => setPointed(place.key)}
            onMouseLeave={() => setPointed(undefined)}
            onFocus={() => {
              setStop(place.key);
              setPointed(place.key);
            }}
            onBlur={() => setPointed(undefined)}
          >
            <span className={classes.name}>{place.name}</span>{" "}
            <span className={classes.number}>{place.number}</span>
          </UnstyledButton>
        ))}
      </Box>
    </Box>
  );
}
