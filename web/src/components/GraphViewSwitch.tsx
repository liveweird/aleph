import { useEffect, useRef } from "react";
import { SegmentedControl } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigationType } from "react-router-dom";
import type { GraphView } from "../hooks/useGraphScope";

/**
 * Which picture the graph page shows. Each picture draws its own, so the one that a choice leads to takes the focus
 * the one before had.
 */
export default function GraphViewSwitch({ view, onLook }: { view: GraphView; onLook: (view: GraphView) => void }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  // Only as the move is made: the state stays with the entry, which a reload or Back comes to again.
  const pushed = useNavigationType() === "PUSH";
  const arrived = useRef((useLocation().state as { switched?: boolean } | null)?.switched === true && pushed);
  useEffect(() => {
    if (arrived.current) ref.current?.querySelector<HTMLInputElement>("input:checked")?.focus();
  }, []);
  return (
    <SegmentedControl
      ref={ref}
      size="xs"
      aria-label={t("fileGroups.view.label")}
      value={view}
      onChange={(next) => onLook(next as GraphView)}
      data={[
        { value: "dependencies", label: t("fileGroups.view.dependencies") },
        { value: "groups", label: t("fileGroups.view.groups") },
      ]}
    />
  );
}
