import { memo } from "react";
import { ViewportPortal, useViewportStore } from "@xyflow/react";
import { framesInView, type ClusterFrame } from "../utils/graphLayout";
import classes from "../theme.module.css";

/**
 * The regions drawn behind the nodes, one per parent. They live in React Flow's viewport portal instead of being nodes:
 * a frame is decoration, not an element, so it must not be selectable, hit-testable or counted where nodes are counted.
 * The portal pans and zooms with the canvas, and `z-index: -1` puts the frames behind nodes and edges. React Flow parent
 * nodes would instead make their members' positions parent-relative.
 */
export default function ClusterFrames({
  frames,
  cull = false,
}: {
  frames: ClusterFrame[];
  /** Mount only the frames in view, as `onlyRenderVisibleElements` does for the nodes. */
  cull?: boolean;
}) {
  if (frames.length === 0) return null;
  return cull ? <FramesInView frames={frames} /> : <Frames frames={frames} />;
}

/** The viewport-culled frames: filtered again whenever the viewport or the canvas size changes. */
function FramesInView({ frames }: { frames: ClusterFrame[] }) {
  const transform = useViewportStore((state) => state.transform);
  const width = useViewportStore((state) => state.width);
  const height = useViewportStore((state) => state.height);
  return <Frames frames={framesInView(frames, transform, width, height)} />;
}

function Frames({ frames }: { frames: ClusterFrame[] }) {
  return (
    <ViewportPortal>
      {frames.map((frame) => (
        <FrameBox key={frame.key} frame={frame} />
      ))}
    </ViewportPortal>
  );
}

/** Memoised: a pan filters the culled list on every change, but a frame that stays in view need not render again. */
const FrameBox = memo(function FrameBox({ frame }: { frame: ClusterFrame }) {
  return (
    <div
      className={classes.graphFrame}
      data-frame={frame.key}
      style={{
        position: "absolute",
        transform: `translate(${frame.x}px, ${frame.y}px)`,
        width: frame.width,
        height: frame.height,
        zIndex: -1,
      }}
    >
      <span className={classes.graphFrameLabel} title={frame.label}>
        {frame.label}
      </span>
    </div>
  );
});
