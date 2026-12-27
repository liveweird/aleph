import { Fragment, memo, useContext, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { GraphNodeContext } from "../hooks/useGraphNodeEvents";
import { CATEGORY_LABELS } from "../utils/graphLabels";
import { GRAPH_NODE_HEIGHT, GRAPH_NODE_WIDTH, type LaidOutNode } from "../utils/graphLayout";
import { kindWords, type GraphElement } from "../utils/graphModel";
import GraphCategoryGlyph from "./GraphCategoryGlyph";
import classes from "../theme.module.css";

/**
 * One element: its category's glyph and box shape, its name, and the exact kind in words. A native button, so that a
 * click, Enter and Space all reach React Flow's node click.
 */
function GraphNode({ data }: NodeProps<LaidOutNode<GraphElement>>) {
  const { t } = useTranslation();
  const { id, name, kind, category, external, test, context } = data.element;
  const { selectedId, tabbableId, focusId, onKeyDown, onFocus, onFocused } = useContext(GraphNodeContext)!;
  const ref = useRef<HTMLButtonElement>(null);
  const takesFocus = focusId === id;

  // An effect, not a call from the key handler: on a virtualized canvas the node may mount only after the pan.
  useEffect(() => {
    if (!takesFocus) return;
    ref.current?.focus({ preventScroll: true });
    onFocused();
  }, [takesFocus, onFocused]);

  const words = kindWords(kind);
  const flags = [test ? t("graph.node.test") : null, external ? t("graph.node.external") : null].filter(
    (flag) => flag !== null,
  );
  // Starts with the words on the box as they stand, so that a voice command naming what is seen finds it (WCAG 2.5.3).
  const label = [
    [name, words, ...flags].join(" "),
    t(CATEGORY_LABELS[category]),
    ...(context ? [t("graph.node.outsideScope")] : []),
  ].join(", ");

  return (
    <div style={{ position: "relative", width: GRAPH_NODE_WIDTH, height: GRAPH_NODE_HEIGHT }}>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <button
        ref={ref}
        type="button"
        className={classes.graphNode}
        style={{ width: "100%", height: "100%" }}
        data-category={category}
        data-external={external}
        data-context={context === true}
        aria-current={selectedId === id ? "true" : undefined}
        aria-label={label}
        title={`${name} (${kind})`}
        tabIndex={tabbableId === id ? 0 : -1}
        onKeyDown={(event) => onKeyDown(id, event)}
        onFocus={() => onFocus(id)}
      >
        <GraphCategoryGlyph category={category} />
        {/* The spaces between the spans are for the text read off the box, which would otherwise run them together. */}
        <span className={classes.graphNodeText}>
          <span className={classes.graphNodeName}>{name}</span>{" "}
          <span className={classes.graphNodeMeta}>
            <span className={classes.graphNodeKind}>{words}</span>
            {flags.map((flag) => (
              <Fragment key={flag}>
                {" "}
                <span className={classes.graphNodeFlag}>{flag}</span>
              </Fragment>
            ))}
          </span>
        </span>
      </button>
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
}

export default memo(GraphNode);
