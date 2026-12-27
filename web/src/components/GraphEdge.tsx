import { memo } from "react";
import { BaseEdge, EdgeLabelRenderer, type Edge, type EdgeProps } from "@xyflow/react";
import { curvePath, curvePoint, type EdgeCurve } from "../utils/graphEdgeCurve";
import type { Certainty, DrawnDependency } from "../utils/graphModel";
import { certaintyDash, edgeOpacity, edgeStroke, edgeWidth } from "../utils/graphStyles";
import classes from "../theme.module.css";

export type GraphEdgeData = {
  dependency: DrawnDependency;
  /** Where it runs (`edgeCurve`): React Flow's handles, on the left and right only, are not used. */
  curve: EdgeCurve;
  /** The counts written on the edge, and its accessible name. */
  label: string;
  name: string;
  showLabel: boolean;
  /** Where along the curve the label sits: the middle, unless something is there (`placeLabels`). */
  labelAt: number;
  /** Selected, or at an end of the selected element. */
  highlighted: boolean;
  /** Something is selected, and this edge has nothing to do with it. */
  faded: boolean;
  /** `edgeWeight`: how heavy it is among those drawn. */
  weight: number;
  /** Its label is shown because the edge, or its other end, is pointed at or focused: above the others. */
  pinned: boolean;
};

/**
 * One dependency edge: the line says how sure it is (solid exact, dotted container, dashed candidate), its width how
 * often, and the accent that it belongs to the selection. The label is for a pointer; the keyboard reaches an edge with
 * E on an element, so it is not a tab stop.
 */
function GraphEdge({ id, markerEnd, data }: EdgeProps<Edge<GraphEdgeData>>) {
  const { dependency, curve, label, name, showLabel, labelAt, highlighted, faded, weight, pinned } = data!;
  let emphasis: "selected" | "rest" | "other" = faded ? "other" : "rest";
  if (highlighted) emphasis = "selected";
  const path = curvePath(curve);
  const at = curvePoint(curve, labelAt);
  const certainty: Certainty = dependency.certainty;
  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        style={{
          stroke: edgeStroke(highlighted),
          strokeWidth: edgeWidth(weight, highlighted),
          // Of the element, not of the stroke: the arrow head fades with its line.
          opacity: edgeOpacity(weight, emphasis),
          strokeDasharray: certaintyDash(certainty),
          strokeLinecap: certainty === "CONTAINER" ? "round" : "butt",
        }}
      />
      {showLabel && (
        <EdgeLabelRenderer>
          <button
            type="button"
            className={`${classes.graphEdgeLabel} nodrag nopan`}
            style={{ transform: `translate(-50%, -50%) translate(${at.x}px, ${at.y}px)` }}
            data-highlighted={highlighted}
            data-pinned={pinned}
            aria-label={name}
            tabIndex={-1}
          >
            {label}
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export default memo(GraphEdge);
