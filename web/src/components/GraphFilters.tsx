import { Button, Checkbox, Chip, Fieldset, Popover, ScrollArea, Stack, Switch } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { useGraphFilterState } from "../hooks/useGraphFilterState";
import { CERTAINTY_LABELS, DEPENDENCY_LABELS } from "../utils/graphLabels";
import { CERTAINTIES, DEPENDENCY_CATEGORIES, type DependencyCategory } from "../utils/graphModel";
import { revealHidden } from "../utils/hiddenText";
import CaptionedChipGroup from "./CaptionedChipGroup";
import GraphCategoryChips from "./GraphCategoryChips";

export interface KindOption {
  kind: string;
  label: string;
  category: DependencyCategory;
}

/** What narrows the picture: the dependency categories, their exact kinds, the certainties, external and test code. */
export default function GraphFilters({
  filters,
  kinds,
}: {
  filters: ReturnType<typeof useGraphFilterState>;
  kinds: readonly KindOption[];
}) {
  const { t } = useTranslation();
  const hiddenKinds = filters.kinds.hidden;
  const toggleKind = (kind: string) => {
    const next = new Set(hiddenKinds);
    if (!next.delete(kind)) next.add(kind);
    filters.kinds.setHidden(next);
  };
  return (
    <>
      <GraphCategoryChips hidden={filters.categories.hidden} onHiddenChange={filters.categories.setHidden} />
      <Popover position="bottom-start" shadow="md" withArrow trapFocus returnFocus width={260}>
        <Popover.Target>
          <Button variant="default" size="xs">
            {hiddenKinds.size === 0
              ? t("graph.filter.kinds")
              : t("graph.filter.kindsOff", { count: hiddenKinds.size })}
          </Button>
        </Popover.Target>
        <Popover.Dropdown p="xs">
          <ScrollArea.Autosize mah={360} type="auto">
            <Stack gap="xs">
              {DEPENDENCY_CATEGORIES.filter((category) => kinds.some((k) => k.category === category)).map((category) => (
                <Fieldset key={category} legend={t(DEPENDENCY_LABELS[category])} variant="unstyled">
                  <Stack gap={6}>
                    {kinds
                      .filter((k) => k.category === category)
                      .map((k) => (
                        <Checkbox
                          key={k.kind}
                          size="xs"
                          label={revealHidden(k.label)}
                          description={k.kind}
                          checked={!hiddenKinds.has(k.kind)}
                          onChange={() => toggleKind(k.kind)}
                        />
                      ))}
                  </Stack>
                </Fieldset>
              ))}
            </Stack>
          </ScrollArea.Autosize>
        </Popover.Dropdown>
      </Popover>
      <Chip.Group
        multiple
        value={CERTAINTIES.filter((c) => !filters.certainties.hidden.has(c))}
        onChange={(shown) => filters.certainties.setHidden(new Set(CERTAINTIES.filter((c) => !shown.includes(c))))}
      >
        <CaptionedChipGroup label={t("graph.filter.certainty")}>
          {CERTAINTIES.map((certainty) => (
            <Chip key={certainty} value={certainty} size="xs" color="gray" variant="light">
              {t(CERTAINTY_LABELS[certainty])}
            </Chip>
          ))}
        </CaptionedChipGroup>
      </Chip.Group>
      <Switch
        size="xs"
        label={t("graph.filter.external")}
        checked={filters.external}
        onChange={(event) => filters.setExternal(event.currentTarget.checked)}
      />
      <Switch
        size="xs"
        label={t("graph.filter.test")}
        checked={filters.test}
        onChange={(event) => filters.setTest(event.currentTarget.checked)}
      />
      {filters.activeFilterCount > 0 && (
        <Button variant="subtle" color="gray" size="xs" onClick={filters.reset}>
          {t("graph.filter.reset")}
        </Button>
      )}
    </>
  );
}
