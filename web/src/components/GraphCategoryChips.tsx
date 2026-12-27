import { Chip } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { DEPENDENCY_LABELS } from "../utils/graphLabels";
import { DEPENDENCY_CATEGORIES, type DependencyCategory } from "../utils/graphModel";
import CaptionedChipGroup from "./CaptionedChipGroup";

/** The dependency categories to draw. All start on; [hidden] holds the ones switched off. */
export default function GraphCategoryChips({
  hidden,
  onHiddenChange,
}: {
  hidden: ReadonlySet<DependencyCategory>;
  onHiddenChange: (hidden: Set<DependencyCategory>) => void;
}) {
  const { t } = useTranslation();
  return (
    <Chip.Group
      multiple
      value={DEPENDENCY_CATEGORIES.filter((category) => !hidden.has(category))}
      onChange={(shown) => onHiddenChange(new Set(DEPENDENCY_CATEGORIES.filter((c) => !shown.includes(c))))}
    >
      <CaptionedChipGroup label={t("graph.chips.dependencies")}>
        {DEPENDENCY_CATEGORIES.map((category) => (
          <Chip key={category} value={category} size="xs" color="gray" variant="light">
            {t(DEPENDENCY_LABELS[category])}
          </Chip>
        ))}
      </CaptionedChipGroup>
    </Chip.Group>
  );
}
