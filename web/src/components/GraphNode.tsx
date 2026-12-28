import { Fragment, memo, useContext, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { GraphMarkContext, GraphNodeContext } from "../hooks/useGraphNodeEvents";
import { useMapNumber, useMarkWords } from "../hooks/useMapNumber";
import { CATEGORY_LABELS } from "../utils/graphLabels";
import { GRAPH_NODE_HEIGHT, GRAPH_NODE_WIDTH } from "../utils/graphLayout";
import { kindWords, type GraphElement } from "../utils/graphModel";
import type { NodeName } from "../utils/graphNames";
import GraphCategoryGlyph from "./GraphCategoryGlyph";
import GraphMark from "./GraphMark";
import classes from "../theme.module.css";

/** A React Flow node of one element, with the name its box shows among the others. */
export type ElementNode = Node<{ element: GraphElement; shownName: NodeName } & Record<string, unknown>>;

/**
 * One element: its category's glyph and box shape, its name, the exact kind in words, and the mark of a chosen measure. A native button, so that a
 * click, Enter and Space all reach React Flow's node click.
 */
function GraphNode({ data }: NodeProps<ElementNode>) {
  const { t } = useTranslation();
  const { id, name, kind, kindLabel, qualifiedName, category, external, test, context } = data.element;
  const { selectedId, tabbableId, focusId, onKeyDown, onFocus, onFocused } = useContext(GraphNodeContext)!;
  const chosen = useContext(GraphMarkContext);
  // Nothing is ever measured on what is not in the repository, and the box says that it is external.
  const mark = external ? null : chosen;
  const markWords = useMarkWords(mark)(data.element);
  const markNumber = useMapNumber(mark ?? "recentReaching")(data.element);
  const ref = useRef<HTMLButtonElement>(null);
  const takesFocus = focusId === id;

  // An effect, not a call from the key handler: on a virtualized canvas the node may mount only after the pan.
  useEffect(() => {
    if (!takesFocus) return;
    ref.current?.focus({ preventScroll: true });
    onFocused();
  }, [takesFocus, onFocused]);

  const words = kindLabel ?? kindWords(kind);
  // A plugin's words for an external element may say so themselves, as "external package" does: once is enough.
  const unsaid = external && !/\bexternal\b/i.test(words);
  const flags = [test ? t("graph.node.test") : null, unsaid ? t("graph.node.external") : null].filter(
    (flag) => flag !== null,
  );
  const { text, full, separator } = data.shownName;
  // Starts with what the box reads, so that a voice command naming what is seen finds it (WCAG 2.5.3): the whole name
  // where the box shows an ending of it, else the cut one, with the whole after it.
  const whole = full.includes(text.replace(/^…/, ""));
  const label = [
    [whole ? full : text, words, ...flags, ...(mark && markNumber ? [markNumber] : [])].join(" "),
    t(CATEGORY_LABELS[category]),
    ...(context ? [t("graph.node.outsideScope")] : []),
    ...(whole ? [] : [t("graph.node.fullName", { name: full })]),
    ...(markWords === undefined ? [] : [markWords]),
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
        title={[`${qualifiedName ?? name} (${words})`, ...(markWords === undefined ? [] : [markWords])].join("\n")}
        tabIndex={tabbableId === id ? 0 : -1}
        onKeyDown={(event) => onKeyDown(id, event)}
        onFocus={() => onFocus(id)}
      >
        <GraphCategoryGlyph category={category} />
        {/* The spaces between the spans are for the text read off the box, which would otherwise run them together. */}
        <span className={classes.graphNodeText}>
          <bdi className={classes.graphNodeName}>
            {(separator ? text.split(separator) : [text]).map((segment, index) => (
              <Fragment key={index}>
                {index > 0 && (
                  <>
                    {separator}
                    <wbr />
                  </>
                )}
                {segment}
              </Fragment>
            ))}
          </bdi>{" "}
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
        {mark && (
          <>
            {" "}
            <GraphMark measure={mark} element={data.element} />
          </>
        )}
      </button>
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
}

export default memo(GraphNode);
