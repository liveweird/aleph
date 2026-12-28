import { Fragment } from "react";
import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import type { GroupName } from "../utils/fileGroups";
import { revealHidden } from "../utils/hiddenText";
import CodeText from "./CodeText";
import ElementLink from "./ElementLink";

/** What boxes and cells that are no group and no package are called. */
// eslint-disable-next-line react-refresh/only-export-components -- what a box or cell is called, beside a group's name
export const ABOUT_LABELS = {
  unsettled: "fileGroups.unsettled",
  loose: "fileGroups.loose",
  homeless: "fileGroups.noPackage",
} as const satisfies Record<string, ParseKeys>;

/** A group's name as one string, for a place that takes text only. */
// eslint-disable-next-line react-refresh/only-export-components -- the same name as the component shows
export function useGroupWords(): (name: GroupName) => string {
  const { t } = useTranslation();
  return ({ words, around, number }) => {
    const said = words.map(revealHidden).join(", ");
    if (around === undefined) return said;
    const counted = number === undefined ? "" : `, ${number}`;
    const central = `${t("fileGroups.around")} ${revealHidden(around)}${counted}`;
    return said ? `${said} (${central})` : central;
  };
}

/**
 * The name of a group as it is shown: in words, else by its most tied file, which also tells two of a name apart. With
 * `central` that file's name is the way to it.
 */
export default function FileGroupName({
  name: { words, around, number },
  central,
}: {
  name: GroupName;
  central?: { id: number; onOpen: (elementId: number) => void };
}) {
  const { t } = useTranslation();
  const bracketed = words.length > 0 && around !== undefined;
  return (
    <>
      {words.map((word, index) => (
        <Fragment key={index}>
          {index > 0 && ", "}
          <CodeText text={word} />
        </Fragment>
      ))}
      {around !== undefined && (
        <>
          {bracketed && " ("}
          {t("fileGroups.around")}{" "}
          {central ? (
            <ElementLink element={{ id: central.id, name: around }} onOpen={central.onOpen} inherit />
          ) : (
            <CodeText text={around} />
          )}
          {number !== undefined && `, ${number}`}
          {bracketed && ")"}
        </>
      )}
    </>
  );
}
