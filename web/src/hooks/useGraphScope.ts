import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import type { Level } from "../api/graph";
import { parseLevel, topLevel } from "../utils/graphScope";

/** What sent the page back to the top: a newer index, or an element the index does not have. */
export type ScopeNotice = "revision" | "element";

function parseId(value: string | null): number | undefined {
  return value !== null && /^(0|[1-9]\d{0,9})$/.test(value) ? Number(value) : undefined;
}

/**
 * The scope, level and revision of the graph, kept in the address. An element's id belongs to one revision, so an
 * address of another revision (or a scope without one) returns to the top and says so.
 */
export function useGraphScope(currentRevision: number) {
  const [params] = useSearchParams();
  const { hash } = useLocation();
  const navigate = useNavigate();
  // Not `setSearchParams`, which would drop the fragment that holds a query.
  const setParams = useCallback(
    (next: Record<string, string>, options?: { replace: boolean }) =>
      void navigate({ search: `?${new URLSearchParams(next).toString()}`, hash }, options),
    [hash, navigate],
  );
  const [notice, setNotice] = useState<ScopeNotice | null>(null);
  const revision = params.get("revision");
  const askedScope = parseId(params.get("scope"));
  const askedLevel = parseLevel(params.get("level"));
  const current = String(currentRevision);
  const outdated = revision === null ? askedScope !== undefined : revision !== current;
  if (outdated && notice !== "revision") setNotice("revision");
  const scopeId = outdated ? undefined : askedScope;
  // Without a scope the level is settled here; inside one it depends on what the scope is.
  const level = scopeId === undefined ? topLevel(askedLevel) : askedLevel;

  const address = (scope: number | undefined, next: Level | undefined) => ({
    revision: current,
    ...(next === undefined ? {} : { level: next }),
    ...(scope === undefined ? {} : { scope: String(scope) }),
  });

  useEffect(() => {
    if (revision === current) return;
    setParams({ revision: current, level: topLevel(askedLevel) }, { replace: true });
  }, [revision, current, askedLevel, setParams]);

  return {
    scopeId,
    level,
    notice,
    dismissNotice: () => setNotice(null),
    /** Moves to another scope or level, as a step Back returns from. */
    show: (scope: number | undefined, next: Level) => {
      setNotice(null);
      setParams(address(scope, next));
    },
    /** Corrects the level of the scope without a step in the history. */
    correct: (next: Level) => setParams(address(scopeId, next), { replace: true }),
    /** The scope is not in this revision. */
    lose: () => {
      setNotice("element");
      setParams(address(undefined, topLevel(askedLevel)), { replace: true });
    },
  };
}
