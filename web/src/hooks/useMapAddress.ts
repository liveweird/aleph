import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { isMapMeasure, type MapMeasure } from "../utils/mapMeasures";

/** What sent the map back to the top: a newer index, or a place the index does not have. */
type MapNotice = "revision" | "element";

const parseId = (value: string | null) =>
  value !== null && /^(0|[1-9]\d{0,9})$/.test(value) ? Number(value) : undefined;

/**
 * The scope, the measure and the revision of the code map, kept in the address. An element's id belongs to one
 * revision, so an address of another one (or a scope without one) returns to the top and says so, as on the graph.
 */
export function useMapAddress(currentRevision: number) {
  const [params, setParams] = useSearchParams();
  const [notice, setNotice] = useState<MapNotice | null>(null);
  const revision = params.get("revision");
  const askedScope = parseId(params.get("scope"));
  const askedMeasure = params.get("measure");
  const measure: MapMeasure = isMapMeasure(askedMeasure) ? askedMeasure : "recentReaching";
  const current = String(currentRevision);
  const outdated = revision === null ? askedScope !== undefined : revision !== current;
  if (outdated && notice !== "revision") setNotice("revision");
  const scopeId = outdated ? undefined : askedScope;

  const address = (scope: number | undefined, by: MapMeasure) => ({
    revision: current,
    measure: by,
    ...(scope === undefined ? {} : { scope: String(scope) }),
  });

  useEffect(() => {
    if (revision === current) return;
    setParams({ revision: current, measure }, { replace: true });
  }, [revision, current, measure, setParams]);

  return {
    scopeId,
    measure,
    notice,
    dismissNotice: () => setNotice(null),
    /** Moves to another scope, as a step Back returns from. */
    show: (scope: number | undefined) => {
      setNotice(null);
      setParams(address(scope, measure));
    },
    /** Colours the same place by something else, without a step in the history. */
    colour: (by: MapMeasure) => setParams(address(scopeId, by), { replace: true }),
    /** The scope is not in this revision. */
    lose: () => {
      setNotice("element");
      setParams(address(undefined, measure), { replace: true });
    },
  };
}
