import {
  Fragment,
  memo,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type SyntheticEvent,
} from "react";
import { ActionIcon, Group, Title } from "@mantine/core";
import { IconCornerDownRight } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { FileGroups, GroupedFile } from "../api/fileGroups";
import { isArrow, nextPlace } from "../utils/codeMapLayout";
import {
  boxesOf,
  gridColumns,
  groupNames,
  isUnsteady,
  packageNames,
  packageText,
  tiesOf,
  type About,
  type Box,
  type Cell,
  type Grouping,
  type Pick,
} from "../utils/fileGroups";
import { formatCount } from "../utils/format";
import { revealHidden } from "../utils/hiddenText";
import CodeText from "./CodeText";
import FileGroupName, { ABOUT_LABELS, useGroupWords } from "./FileGroupName";
import PackageName from "./PackageName";
import mapClasses from "./CodeMap.module.css";
import classes from "./FileGroups.module.css";

/** How many of the tied files the hint names. */
const CLOSEST = 4;
const SQUARE = 16;

interface Actions {
  onPick: (packageId: number) => void;
  onEnter: (packageId: number) => void;
}

interface BoxesProps extends Actions {
  data: FileGroups;
  boxes: Box[];
  picks: readonly Pick[];
  scopeId: number | undefined;
}

/** What is said of a file whose group has no name. */
const unnamed = (file: GroupedFile) => (file.groupId === undefined ? "fileGroups.loose" : "fileGroups.unsettled");

/** Everything in the picture. Memoised: a hint must not draw thousands of squares again. */
const Boxes = memo(function Boxes({ data, boxes, picks, scopeId, onPick, onEnter }: BoxesProps) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => formatCount(value, i18n.resolvedLanguage);
  const words = useGroupWords();
  const names = useMemo(() => packageNames(data), [data]);
  const groups = useMemo(() => groupNames(data), [data]);
  const hueOf = (packageId: number | undefined) => picks.find((pick) => pick.packageId === packageId)?.hue ?? "rest";

  /** A file's name, its package, its group, and that it is not steady there where it is drawn hollow. */
  const said = (file: GroupedFile) => {
    const held = file.packageId === undefined ? undefined : names.get(file.packageId);
    const group = file.groupId === undefined ? undefined : groups.get(file.groupId);
    return [
      revealHidden(file.name),
      held ? `${t("fileGroups.package")} ${packageText(held, "full")}` : t("fileGroups.noPackage"),
      group ? `${t("fileGroups.group")} ${words(group)}` : t(unnamed(file)),
      ...(isUnsteady(file) ? [t("fileGroups.notSteady")] : []),
    ].join(", ");
  };

  /** A package's name, which gives it a colour or takes it away. */
  const packageButton = (id: number, place: string, files: number, onDoubleClick?: () => void) => {
    const named = names.get(id)!;
    const coloured = hueOf(id) !== "rest";
    return (
      <button
        type="button"
        className={classes.name}
        data-place={place}
        tabIndex={-1}
        aria-pressed={coloured}
        title={t(coloured ? "fileGroups.uncolour" : "fileGroups.colour", { name: packageText(named, "full") })}
        // The second click of a double one would take back what the first did.
        onClick={(event) => {
          if (event.detail < 2) onPick(id);
        }}
        onDoubleClick={onDoubleClick}
      >
        <PackageName named={named} form="short" />{" "}
        <span className={classes.count}>{count(files)}</span>
      </button>
    );
  };

  /** What a box or a cell that is no package is called. */
  const heading = (about: About, box: Box) => {
    if (about.kind === "group") return <FileGroupName name={groups.get(about.id)!} />;
    if (about.kind === "others") {
      const ofGroups = box.about.kind === "package" || box.about.kind === "homeless";
      return t(ofGroups ? "fileGroups.otherGroups" : "fileGroups.otherPackages", { count: about.of, value: count(about.of) });
    }
    return t(ABOUT_LABELS[about.kind as keyof typeof ABOUT_LABELS]);
  };

  const cellName = (box: Box, cell: Cell) => {
    const { about } = cell;
    if (about.kind === "package") return packageButton(about.id, `${box.key} ${cell.key}`, cell.files.length);
    return (
      <div className={classes.name}>
        {heading(about, box)} <span className={classes.count}>{count(cell.files.length)}</span>
      </div>
    );
  };

  const title = (box: Box) => {
    const { about, key } = box;
    const files = t("codeMap.total", { count: box.files, value: count(box.files) });
    if (about.kind !== "package") {
      return (
        <Title order={3} className={classes.title}>
          {heading(about, box)} <span className={classes.count}>{files}</span>
        </Title>
      );
    }
    const inside = about.id === scopeId;
    return (
      <Group gap={6} mb={7} wrap="nowrap" align="center">
        <Title order={3} className={classes.title} mb={0}>
          {packageButton(about.id, key, box.files, inside ? undefined : () => onEnter(about.id))}
        </Title>
        {!inside && (
          <ActionIcon
            size="xs"
            variant="subtle"
            color="gray"
            className={classes.enter}
            data-place={`${key} enter`}
            tabIndex={-1}
            aria-label={t("fileGroups.enter", { name: packageText(names.get(about.id)!, "full") })}
            title={t("fileGroups.enter", { name: packageText(names.get(about.id)!, "full") })}
            onClick={() => onEnter(about.id)}
          >
            <IconCornerDownRight size={14} aria-hidden="true" />
          </ActionIcon>
        )}
      </Group>
    );
  };

  return (
    <div className={classes.boxes}>
      {boxes.map((box) => (
        <section key={box.key} className={classes.box}>
          {title(box)}
          <div className={classes.cells}>
            {box.cells.map((cell) => (
              <div key={cell.key} className={classes.cell}>
                {cellName(box, cell)}
                <div className={classes.files} style={{ width: gridColumns(cell.files.length) * SQUARE }}>
                  {cell.files.map((file) => (
                    <button
                      key={file.id}
                      type="button"
                      className={`${classes.square} ${classes.ink}`}
                      data-place={`file ${file.id}`}
                      data-file={file.id}
                      data-hue={hueOf(file.packageId)}
                      data-hollow={isUnsteady(file) || undefined}
                      tabIndex={-1}
                      aria-label={said(file)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
});

interface Hint {
  file: GroupedFile;
  place: CSSProperties;
}

/** Below this much of the window left under a square, its hint stands above it. */
const HINT_ROOM = 170;

/** Under the square and from its left edge; turned where the window or the picture ends there. */
function beside(square: DOMRect, picture: DOMRect): CSSProperties {
  const above = square.bottom > window.innerHeight - HINT_ROOM;
  const leftwards = square.left - picture.left > picture.width / 2;
  return {
    ...(above ? { bottom: picture.bottom - square.top + 6 } : { top: square.bottom - picture.top + 6 }),
    ...(leftwards ? { right: picture.right - square.right } : { left: square.left - picture.left }),
  };
}

/**
 * The files of a revision as squares in boxes. It is one stop for the Tab key, and the arrow keys move inside it. The
 * page's table has the same numbers for whoever cannot use a picture.
 */
export default function FileGroupsPicture({
  data,
  by,
  picks,
  scopeId,
  onPick,
  onEnter,
  onOpen,
}: Actions & {
  data: FileGroups;
  by: Grouping;
  picks: readonly Pick[];
  scopeId: number | undefined;
  onOpen: (fileId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const root = useRef<HTMLDivElement>(null);
  const hintId = useId();
  const [hint, setHint] = useState<Hint | null>(null);
  const boxes = useMemo(() => boxesOf(data, by), [data, by]);
  const files = useMemo(() => new Map(data.files.map((file) => [file.id, file])), [data]);
  const ties = useMemo(() => tiesOf(data), [data]);
  const names = useMemo(() => packageNames(data), [data]);
  const groups = useMemo(() => groupNames(data), [data]);
  /** The square that is pointed at, and everything lit with it. */
  const lit = useRef<HTMLElement[]>([]);

  const all = (selector: string) => [...root.current!.querySelectorAll<HTMLElement>(selector)];

  // One place is reached by Tab. The attribute is kept here and not in the state: moving it must not draw everything.
  useLayoutEffect(() => {
    if (!root.current!.querySelector('[data-place][tabindex="0"]')) all("[data-place]")[0].tabIndex = 0;
  });

  const unlight = () => {
    for (const square of lit.current) {
      delete square.dataset.on;
      delete square.dataset.me;
      square.removeAttribute("aria-describedby");
    }
    lit.current = [];
    delete root.current!.dataset.hot;
  };

  /** Lights a square and the files tied to it, and says what it is. Nothing else is drawn again. */
  const point = (square: HTMLElement | null) => {
    if (square === (lit.current[0] ?? null)) return;
    unlight();
    if (!square) {
      setHint(null);
      return;
    }
    const id = Number(square.dataset.file);
    const tied = new Set(ties.get(id)?.map(String));
    lit.current = [square, ...all("[data-file]").filter((other) => tied.has(other.dataset.file!))];
    for (const one of lit.current) one.dataset.on = "true";
    square.dataset.me = "true";
    square.setAttribute("aria-describedby", hintId);
    root.current!.dataset.hot = "true";
    setHint({ file: files.get(id)!, place: beside(square.getBoundingClientRect(), root.current!.getBoundingClientRect()) });
  };

  const squareOf = (event: SyntheticEvent) => (event.target as HTMLElement).closest<HTMLElement>("[data-file]");

  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") point(null);
    if (!isArrow(event.key)) return;
    const from = (event.target as HTMLElement).closest<HTMLElement>("[data-place]");
    if (!from) return;
    event.preventDefault();
    const where = (element: HTMLElement) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { element, x, y, width, height };
    };
    nextPlace(where(from), event.key, all("[data-place]").map(where))?.element.focus();
  };

  const shown = hint?.file;
  const held = shown?.packageId === undefined ? undefined : names.get(shown.packageId);
  const group = shown?.groupId === undefined ? undefined : groups.get(shown.groupId);
  const closest = shown ? (ties.get(shown.id) ?? []).slice(0, CLOSEST).map((id) => files.get(id)!) : [];

  return (
    <div
      ref={root}
      className={classes.picture}
      role="group"
      aria-label={t("fileGroups.label")}
      onKeyDown={move}
      onMouseOver={(event) => point(squareOf(event))}
      onMouseLeave={() => point(null)}
      onFocus={(event) => {
        const place = (event.target as HTMLElement).closest<HTMLElement>("[data-place]");
        if (place) {
          for (const other of all('[data-place][tabindex="0"]')) other.tabIndex = -1;
          place.tabIndex = 0;
        }
        point(squareOf(event));
      }}
      onBlur={() => point(null)}
      onClick={(event) => {
        const square = squareOf(event);
        if (square) onOpen(Number(square.dataset.file));
      }}
    >
      <Boxes data={data} boxes={boxes} picks={picks} scopeId={scopeId} onPick={onPick} onEnter={onEnter} />
      {hint && (
        <div
          id={hintId}
          role="tooltip"
          className={`${mapClasses.hint} ${classes.hint}`}
          style={hint.place}
        >
          <strong>
            <CodeText text={hint.file.name} />
          </strong>
          <span>
            {held ? (
              <>
                {t("fileGroups.package")} <PackageName named={held} form="full" />
              </>
            ) : (
              t("fileGroups.noPackage")
            )}
          </span>
          <span>
            {group ? (
              <>
                {t("fileGroups.group")} <FileGroupName name={group} />
              </>
            ) : (
              t(unnamed(hint.file))
            )}
            {hint.file.together !== undefined &&
              `, ${t("fileGroups.together", { percent: formatCount(hint.file.together, i18n.resolvedLanguage) })}`}
          </span>
          {closest.length > 0 && (
            <span>
              {t("fileGroups.closest")}{" "}
              {closest.map((file, index) => (
                <Fragment key={file.id}>
                  {index > 0 && ", "}
                  <CodeText text={file.name} />
                </Fragment>
              ))}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
