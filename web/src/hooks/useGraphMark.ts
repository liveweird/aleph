import { isMapMeasure, type MapMeasure } from "../utils/mapMeasures";
import { useStoredState } from "./useStoredState";

/** No mark, as the device remembers it. */
export const NO_MARK = "none";
export type GraphMarkChoice = MapMeasure | typeof NO_MARK;
const isMark = (value: unknown) => value === NO_MARK || isMapMeasure(value);

/** The measure the boxes of a picture are marked with: chosen once, for every picture on this device. */
export function useGraphMark() {
  const [mark, setMark] = useStoredState<GraphMarkChoice>("graph.mark", NO_MARK, isMark);
  return { mark, setMark, measure: mark === NO_MARK ? null : mark };
}
