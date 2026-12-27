import { memo } from "react";
import { BaseEdge, EdgeLabelRenderer, getBezierPath, type Edge, type EdgeProps } from "@xyflow/react";
import { bezierPoint } from "../utils/graphLabelPlacement";
import type { Certainty, DrawnDependency } from "../utils/graphModel";
import { certaintyDash, edgeStroke, edgeWidth } from "../utils/graphStyles";
import classes from "../theme.module.css";

export type GraphEdgeData = {
  dependency: DrawnDependency;
  /** The counts written on the edge, and its accessible name. */
  label: string;
  name: string;
  showLabel: boolean;
  /** Where along the curve the label sits: the middle, unless something is there (`placeLabels`). */
  labelAt: number;
  /** Selected, or at an end of the selected element. */
  highlighted: boolean;
};

/**
 * One dependency edge: the line says how sure it is (solid exact, dotted container, dashed candidate), its width how
 * often, and the accent that it belongs to the selection. The label is for a pointer; the keyboard reaches an edge with
 * E on an element, so it is not a tab stop.
 */
function GraphEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  data,
}: EdgeProps<Edge<GraphEdgeData>>) {
  const [path, middleX, middleY] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  });
  const { dependency, label, name, showLabel, labelAt, highlighted } = data!;
  const at =
    labelAt === 0.5
      ? { x: middleX, y: middleY }
      : bezierPoint({ x: sourceX, y: sourceY }, { x: targetX, y: targetY }, labelAt);
  const certainty: Certainty = dependency.certainty;
  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        style={{
          stroke: edgeStroke(highlighted),
          strokeWidth: edgeWidth(dependency.total, highlighted),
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
