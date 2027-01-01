import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

/** Which of the two pictures is shown. */
export type TablesView = "use" | "relations";

interface Shown {
  view: TablesView;
  outside: boolean;
  tableId?: number;
  packageId?: number;
}

const parseId = (value: string | null) =>
  value !== null && /^(0|[1-9]\d{0,9})$/.test(value) ? Number(value) : undefined;

function addressOf(revision: string, { view, outside, tableId, packageId }: Shown) {
  return {
    revision,
    ...(view === "use" ? {} : { view }),
    ...(tableId === undefined ? {} : { table: String(tableId) }),
    ...(packageId === undefined ? {} : { package: String(packageId) }),
    ...(outside ? { outside: "on" } : {}),
  };
}

/**
 * The picture, the filters, the chosen table and the revision of the tables page, kept in the address. Ids belong to one
 * revision, so an address of another one (or an id without one) drops them and says so, as on the code map.
 */
export function useTablesAddress(currentRevision: number) {
  const [params, setParams] = useSearchParams();
  const [dropped, setDropped] = useState(false);
  const revision = params.get("revision");
  const askedTable = parseId(params.get("table"));
  const askedPackage = parseId(params.get("package"));
  const view: TablesView = params.get("view") === "relations" ? "relations" : "use";
  const outside = params.get("outside") === "on";
  const current = String(currentRevision);
  const named = askedTable !== undefined || askedPackage !== undefined;
  const outdated = revision === null ? named : revision !== current;
  if (outdated && named && !dropped) setDropped(true);
  const shown: Shown = {
    view,
    outside,
    tableId: outdated ? undefined : askedTable,
    packageId: outdated ? undefined : askedPackage,
  };

  useEffect(() => {
    if (revision === current) return;
    setParams(addressOf(current, { view, outside }), { replace: true });
  }, [revision, current, view, outside, setParams]);

  const move = (next: Partial<Shown>, replace = false) => {
    setDropped(false);
    setParams(addressOf(current, { ...shown, ...next }), { replace });
  };

  return {
    ...shown,
    dropped,
    dismissNotice: () => setDropped(false),
    /** The picture and the filters are steps that Back returns from. */
    look: (next: TablesView) => move({ view: next }),
    filterOutside: (next: boolean) => move({ outside: next }),
    filterPackage: (next: number | undefined) => move({ packageId: next }),
    showAll: () => move({ outside: false, packageId: undefined }),
    /** Choosing a table is no step in the history. */
    choose: (tableId: number) => move({ tableId }, true),
  };
}
