import type { MouseEvent } from "react";
import { Group, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { packageText, type Named, type Pick } from "../utils/fileGroups";
import PackageName from "./PackageName";
import classes from "./FileGroups.module.css";

/** The packages that have a hue, what grey stands for and what a hollow square says. */
export default function FileGroupsLegend({
  names,
  picks,
  onPick,
  onLast,
}: {
  names: ReadonlyMap<number, Named>;
  picks: readonly Pick[];
  onPick: (packageId: number) => void;
  /** Takes the focus where no button of the legend comes after the one that goes. */
  onLast: () => void;
}) {
  const { t } = useTranslation();
  const swatch = (hue: number | "rest", hollow?: boolean) => (
    <span className={`${classes.swatch} ${classes.ink}`} data-hue={hue} data-hollow={hollow} aria-hidden="true" />
  );
  /** Takes a colour away. The button goes with it, so the keyboard's place moves on first. */
  const take = (packageId: number, event: MouseEvent<HTMLButtonElement>) => {
    // A key press has no click count: a pointer has no place to keep, and would light the picture.
    if (event.detail === 0) {
      const next = event.currentTarget.parentElement!.nextElementSibling!.querySelector("button");
      if (next) next.focus();
      else onLast();
    }
    onPick(packageId);
  };
  return (
    <Group component="ul" aria-label={t("fileGroups.legend.label")} gap="4px 16px" p={0} m={0} style={{ listStyle: "none" }}>
      {[...picks]
        .sort((a, b) => a.hue - b.hue)
        .map(({ packageId, hue }) => {
          const named = names.get(packageId)!;
          return (
            <li key={packageId}>
              <button
                type="button"
                className={classes.legendName}
                aria-pressed="true"
                title={t("fileGroups.uncolour", { name: packageText(named, "full") })}
                onClick={(event) => take(packageId, event)}
              >
                {swatch(hue)}
                <PackageName named={named} form="short" />
              </button>
            </li>
          );
        })}
      <Group component="li" gap={6} wrap="nowrap">
        {swatch("rest")}
        <Text size="xs">{t("fileGroups.legend.other")}</Text>
      </Group>
      <Group component="li" gap={6} wrap="nowrap">
        {swatch("rest", true)}
        <Text size="xs">{t("fileGroups.legend.hollow")}</Text>
      </Group>
    </Group>
  );
}
