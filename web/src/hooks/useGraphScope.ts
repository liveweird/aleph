import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { usePeriod } from "./usePeriod";
import type { GroupGrain } from "../api/fileGroups";
import type { Level } from "../api/graph";
import { defaultGrouping, parseGrouping, type Grouping } from "../utils/fileGroups";
import { parseLevel, topLevel } from "../utils/graphScope";

/** What sent the page back to the top: a newer index, or an element the index does not have. */
export type ScopeNotice = "revision" | "element";

/** Which picture the graph page shows. */
export type GraphView = "dependencies" | "groups";

export const parseGraphView = (value: string | null): GraphView => (value === "groups" ? "groups" : "dependencies");

function parseId(value: string | null): number | undefined {
  return value !== null && /^(0|[1-9]\d{0,9})$/.test(value) ? Number(value) : undefined;
}

/** What of the groups the address says, beside the scope. `by` is absent where the reader has not chosen. */
interface Shown {
  view: GraphView;
  by?: Grouping;
  grain: GroupGrain;
}

/**
 * Each picture's address holds its own settings. A grouping the reader chose is kept, also where it is the place's own,
 * so that a move does not forget it.
 */
function addressOf(revision: string, scope: number | undefined, level: Level | undefined, { view, by, grain }: Shown) {
  const at: Record<string, string> = scope === undefined ? {} : { scope: String(scope) };
  if (view === "dependencies") return { revision, ...(level === undefined ? {} : { level }), ...at };
  return {
    revision,
    view,
    ...(by === undefined ? {} : { by }),
    ...(grain === "COARSE" ? {} : { grain }),
    ...at,
  };
}

/**
 * The picture, its settings, the scope, the level and the revision of the graph page, kept in the address. An element's
 * id belongs to one revision, so an address of another revision (or a scope without one) returns to the top and says so.
 */
export function useGraphScope(currentRevision: number) {
  const [params] = useSearchParams();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const { keep } = usePeriod();
  // Not `setSearchParams`, which would drop the fragment that holds a query.
  const setParams = useCallback(
    (next: Record<string, string>, options?: { replace?: boolean; state?: unknown }) =>
      // With the period: put back afterwards it would be a second move, which takes the focus this one gives.
      void navigate({ search: keep(`?${new URLSearchParams(next).toString()}`), hash }, options),
    [hash, navigate, keep],
  );
  const [notice, setNotice] = useState<ScopeNotice | null>(null);
  const revision = params.get("revision");
  const askedScope = parseId(params.get("scope"));
  const askedLevel = parseLevel(params.get("level"));
  const view = parseGraphView(params.get("view"));
  const askedBy = parseGrouping(params.get("by"));
  const grain: GroupGrain = params.get("grain") === "FINE" ? "FINE" : "COARSE";
  const current = String(currentRevision);
  const outdated = revision === null ? askedScope !== undefined : revision !== current;
  if (outdated && notice !== "revision") setNotice("revision");
  const scopeId = outdated ? undefined : askedScope;
  // Without a scope the level is settled here; inside one it depends on what the scope is.
  const level = scopeId === undefined ? topLevel(askedLevel) : askedLevel;

  const address = (scope: number | undefined, next: Level | undefined, shown?: Partial<Shown>) =>
    addressOf(current, scope, next, { view, by: askedBy, grain, ...shown });

  useEffect(() => {
    if (revision === current) return;
    setParams(addressOf(current, undefined, topLevel(askedLevel), { view, by: askedBy, grain }), { replace: true });
  }, [revision, current, askedLevel, view, askedBy, grain, setParams]);

  return {
    scopeId,
    level,
    view,
    by: askedBy ?? defaultGrouping(scopeId),
    grain,
    notice,
    dismissNotice: () => setNotice(null),
    /** Moves to another scope or level, as a step Back returns from. The groups have no level. */
    show: (scope: number | undefined, next?: Level) => {
      setNotice(null);
      setParams(address(scope, next));
    },
    /** Shows the same place as the other picture, and says so to the page that draws it, for the keyboard. */
    look: (next: GraphView) => {
      setNotice(null);
      const top = scopeId === undefined ? topLevel(undefined) : undefined;
      setParams(address(scopeId, top, { view: next }), { state: { switched: true } });
    },
    arrange: (by: Grouping) => {
      setNotice(null);
      setParams(address(scopeId, undefined, { by }));
    },
    cut: (next: GroupGrain) => {
      setNotice(null);
      setParams(address(scopeId, undefined, { grain: next }));
    },
    /** Moves the groups up to what holds the scope, without a step in the history. */
    raise: (scope: number | undefined) => setParams(address(scope, undefined), { replace: true }),
    /** Corrects the level of the scope without a step in the history. */
    correct: (next: Level) => setParams(address(scopeId, next), { replace: true }),
    /** The scope is not in this revision. */
    lose: () => {
      setNotice("element");
      setParams(address(undefined, topLevel(askedLevel)), { replace: true });
    },
  };
}
