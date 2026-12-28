import { Group, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { Named, Pick } from "../utils/fileGroups";
import { revealHidden } from "../utils/hiddenText";
import CodeText from "./CodeText";
import classes from "./FileGroups.module.css";

/** The packages that have a hue, what grey stands for and what a hollow square says. */
export default function FileGroupsLegend({
  names,
  picks,
  onPick,
}: {
  names: ReadonlyMap<number, Named>;
  picks: readonly Pick[];
  onPick: (packageId: number) => void;
}) {
  const { t } = useTranslation();
  const swatch = (hue: number | "rest", hollow?: boolean) => (
    <span className={`${classes.swatch} ${classes.ink}`} data-hue={hue} data-hollow={hollow} aria-hidden="true" />
  );
  return (
    <Group component="ul" aria-label={t("fileGroups.legend.label")} gap="4px 16px" p={0} m={0} style={{ listStyle: "none" }}>
      {[...picks]
        .sort((a, b) => a.hue - b.hue)
        .map(({ packageId, hue }) => {
          const { full, short } = names.get(packageId)!;
          return (
            <li key={packageId}>
              <button
                type="button"
                className={classes.legendName}
                aria-pressed="true"
                title={t("fileGroups.uncolour", { name: revealHidden(full) })}
                onClick={() => onPick(packageId)}
              >
                {swatch(hue)}
                <CodeText text={short} />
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
