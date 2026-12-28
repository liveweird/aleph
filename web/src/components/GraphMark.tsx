import { useMapNumber } from "../hooks/useMapNumber";
import { MAP_MEASURE_STYLES, shadeOf, type MapMeasure, type Measured } from "../utils/mapMeasures";
import mapClasses from "./CodeMap.module.css";
import classes from "../theme.module.css";

/** The number of one measure in the corner of a graph's box, in the shade the code map gives it. */
export default function GraphMark({ measure, element }: { measure: MapMeasure; element: Measured }) {
  const number = useMapNumber(measure);
  const shade = shadeOf(measure, MAP_MEASURE_STYLES[measure].of(element));
  return (
    <span className={`${classes.graphMark} ${mapClasses.shade}`} data-shade={shade}>
      {number(element)}
    </span>
  );
}
