import { memo, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Box, Text, UnstyledButton } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { useTranslation } from "react-i18next";
import type { CodeMap as CodeMapData } from "../api/codeMap";
import { useMapNumber } from "../hooks/useMapNumber";
import {
  isArrow,
  layoutMap,
  nameLines,
  nextPlace,
  stem,
  type MapBox,
  type MapLayout,
  type MapTile,
} from "../utils/codeMapLayout";
import { formatCount } from "../utils/format";
import { revealHidden } from "../utils/hiddenText";
import { MAP_MEASURE_STYLES, mapMeasureWords, shadeOf, type MapMeasure } from "../utils/mapMeasures";
import classes from "./CodeMap.module.css";

/** How long a click on a package waits for a second one, which goes into it instead of opening its panel. */
const DOUBLE_CLICK_MS = 300;
/** Below this many pixels a tile has no room for its padding. */
const SMALL = 12;
const at = ({ x, y, width, height }: { x: number; y: number; width: number; height: number }) => ({
  left: x,
  top: y,
  width: Math.max(width, 1),
  height: Math.max(height, 1),
});

/** What is written on a tile: its name where a whole one fits, and the number of the strongest, which comes first. */
function writingOn({ file, width, height }: MapTile, number: string, strong: boolean) {
  const lines = (room: number) => nameLines(stem(revealHidden(file.name)), width - 8, Math.floor(room / 13), 11);
  if (!strong) return { lines: height < 15 ? [] : lines(height - 2) };
  if (height < 14 || width < 24) return { lines: [] };
  return { number, lines: lines(height - 16) };
}

type Hint = { text: string; x: number; y: number };

interface PlacesProps {
  layout: MapLayout;
  measure: MapMeasure;
  /** Whether the changes of a period are counted. */
  inPeriod: boolean;
  strongest: ReadonlySet<number>;
  marked: number | undefined;
  /** The one place that Tab reaches; the arrow keys move it. */
  tabStop: number | undefined;
  onHint: (hint: Hint | null) => void;
  onFocus: (id: number) => void;
  onOpen: (id: number) => void;
  onEnter: (id: number) => void;
}

/** Everything on the map. Memoised: a hint that follows the pointer must not draw thousands of tiles again. */
const Places = memo(function Places(props: PlacesProps) {
  const { layout, measure, strongest, marked, tabStop, onHint, onFocus, onOpen, onEnter } = props;
  const { t, i18n } = useTranslation();
  const number = useMapNumber(measure, props.inPeriod);
  const { label } = mapMeasureWords(measure, props.inPeriod);
  const waiting = useRef<ReturnType<typeof setTimeout>>(undefined);
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const lines = (value: number) => t("codeMap.lines", { count: value, value: count(value) });

  const common = (id: number, text: string, place: { x: number; y: number; height: number }, first?: string) => {
    const hint = { text, x: place.x, y: place.y + place.height };
    return {
      "data-place": id,
      // Begins with what is seen, the number too, so that a voice command naming it finds it (WCAG 2.5.3).
      "aria-label": first === undefined ? text : `${first} ${text}`,
      tabIndex: tabStop === id ? 0 : -1,
      onMouseEnter: () => onHint(hint),
      onMouseLeave: () => onHint(null),
      onFocus: () => {
        onFocus(id);
        onHint(hint);
      },
      onBlur: () => onHint(null),
    };
  };
  const head = (box: MapBox) => {
    const { id, files, lines: size } = box.container;
    const text = t("codeMap.box", {
      name: revealHidden(box.container.name),
      files: t("codeMap.total", { count: files, value: count(files) }),
      lines: lines(size),
    });
    return (
      <UnstyledButton
        key={`head ${id}`}
        className={classes.head}
        data-module={box.container.category === "MODULE" || undefined}
        style={at({ ...box, height: box.head })}
        {...common(id, text, { ...box, height: box.head })}
        onClick={(event) => {
          clearTimeout(waiting.current);
          // A key press has no second one to wait for.
          if (event.detail === 0) onEnter(id);
          else waiting.current = setTimeout(() => onOpen(id), DOUBLE_CLICK_MS);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || !event.shiftKey) return;
          // Else the button would also click, which goes into it.
          event.preventDefault();
          onOpen(id);
        }}
        onDoubleClick={() => {
          clearTimeout(waiting.current);
          onEnter(id);
        }}
      >
        {revealHidden(box.label)}
      </UnstyledButton>
    );
  };

  return (
    <>
      {layout.boxes.map((box) => (
        <div key={`box ${box.container.id}`} className={classes.box} style={at(box)} />
      ))}
      {layout.boxes.filter((box) => box.head > 0).map(head)}
      {layout.tiles.map((tile) => {
        const { file } = tile;
        const value = number(file);
        const text = t("codeMap.file", {
          name: revealHidden(file.name),
          value: value === "" ? t("measures.notMeasured") : `${t(label)} ${value}`,
          lines: lines(file.lines),
        });
        const written = writingOn(tile, value, strongest.has(file.id));
        return (
          <UnstyledButton
            key={file.id}
            className={`${classes.tile} ${classes.shade}`}
            data-shade={shadeOf(measure, MAP_MEASURE_STYLES[measure].of(file))}
            data-small={tile.width < SMALL || tile.height < SMALL || undefined}
            data-marked={marked === file.id || undefined}
            style={at(tile)}
            {...common(file.id, text, tile, written.number)}
            onClick={() => onOpen(file.id)}
          >
            {written.number !== undefined && (
              <>
                <span className={classes.strong}>{written.number}</span>{" "}
              </>
            )}
            {written.lines.map((line, index) => (
              <span key={index}>{line}</span>
            ))}
          </UnstyledButton>
        );
      })}
    </>
  );
});

/**
 * The files of a revision as nested rectangles: the area is their lines, the colour one measure. It is one stop for the
 * Tab key, and the arrow keys move inside it. The page's list has the same numbers for whoever cannot use a picture.
 */
export default function CodeMap({
  map,
  measure,
  strongest,
  marked,
  onOpen,
  onEnter,
}: {
  map: CodeMapData;
  measure: MapMeasure;
  /** The files that carry their number. */
  strongest: ReadonlySet<number>;
  /** A file pointed at elsewhere on the page. */
  marked?: number;
  onOpen: (elementId: number) => void;
  onEnter: (containerId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const { ref, width, height } = useElementSize<HTMLDivElement>();
  const layout = useMemo(() => layoutMap(map, width, height), [map, width, height]);
  const [hint, setHint] = useState<Hint | null>(null);
  const [stop, setStop] = useState<number>();

  const places = useMemo(
    () => [
      ...layout.tiles.map((tile) => ({ ...tile, id: tile.file.id })),
      ...layout.boxes.filter((box) => box.head > 0).map((box) => ({ ...box, height: box.head, id: box.container.id })),
    ],
    [layout],
  );
  // The place that was left may be gone from another picture.
  const tabStop = places.find((place) => place.id === stop) ?? places.at(0);

  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") setHint(null);
    if (!isArrow(event.key) || !tabStop) return;
    event.preventDefault();
    const next = nextPlace(tabStop, event.key, places);
    if (next) event.currentTarget.querySelector<HTMLElement>(`[data-place="${next.id}"]`)?.focus();
  };

  return (
    <>
      <Box ref={ref} className={classes.map} role="group" aria-label={t("codeMap.label")} onKeyDown={move}>
        <Places
          layout={layout}
          measure={measure}
          inPeriod={map.period !== undefined}
          strongest={strongest}
          marked={marked}
          tabStop={tabStop?.id}
          onHint={setHint}
          onFocus={setStop}
          onOpen={onOpen}
          onEnter={onEnter}
        />
        {hint && (
          // The button it belongs to has the same words as its name.
          <div
            className={classes.hint}
            aria-hidden="true"
            style={{
              ...(hint.x > width / 2 ? { right: Math.max(width - hint.x - 40, 0) } : { left: hint.x }),
              ...(hint.y > height - 60 ? { bottom: height - hint.y + 40 } : { top: hint.y + 6 }),
            }}
          >
            {hint.text}
          </div>
        )}
      </Box>
      {layout.unseen > 0 && width > 0 && (
        <Text size="xs" c="dimmed">
          {t("codeMap.unseen", { count: layout.unseen, value: formatCount(layout.unseen, i18n.resolvedLanguage) })}
        </Text>
      )}
    </>
  );
}
