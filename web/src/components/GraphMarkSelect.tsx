import { NativeSelect, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { NO_MARK, type GraphMarkChoice } from "../hooks/useGraphMark";
import { usePeriod } from "../hooks/usePeriod";
import { MAP_MEASURE_STYLES, MAP_MEASURES } from "../utils/mapMeasures";

/** What the boxes of a picture are marked with, for the row above it. */
export default function GraphMarkSelect({
  mark,
  onMark,
}: {
  mark: GraphMarkChoice;
  onMark: (mark: GraphMarkChoice) => void;
}) {
  const { t } = useTranslation();
  const { period } = usePeriod();
  return (
    <>
      <Text size="xs" fw={500} c="dimmed" id="graph-mark">
        {t("graph.mark.label")}
      </Text>
      <NativeSelect
        size="xs"
        aria-labelledby="graph-mark"
        value={mark}
        onChange={(event) => onMark(event.currentTarget.value as GraphMarkChoice)}
        data={[
          { value: NO_MARK, label: t("graph.mark.none") },
          ...MAP_MEASURES.map((value) => ({ value, label: t(MAP_MEASURE_STYLES[value].label) })),
        ]}
      />
      {/* On the boxes themselves a number says nothing of where it is from. */}
      {period && mark !== NO_MARK && MAP_MEASURE_STYLES[mark].inPeriod && (
        <Text size="xs" c="dimmed">
          {t("period.wholeMark")}
        </Text>
      )}
    </>
  );
}
