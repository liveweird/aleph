import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

export type EndpointsView = "paths" | "tables";

interface Shown {
  view: EndpointsView;
  q: string;
  writeOnly: boolean;
  endpointId?: number;
  tableId?: number;
}

const parseId = (value: string | null) =>
  value !== null && /^(0|[1-9]\d{0,9})$/.test(value) ? Number(value) : undefined;

function addressOf(revision: string, { view, q, writeOnly, endpointId, tableId }: Shown) {
  return {
    revision,
    ...(view === "tables" ? { view } : {}),
    ...(endpointId === undefined ? {} : { endpoint: String(endpointId) }),
    ...(tableId === undefined ? {} : { table: String(tableId) }),
    ...(q === "" ? {} : { q }),
    ...(writeOnly ? { write: "on" } : {}),
  };
}

/**
 * The picture, the filters, the chosen endpoint and table and the revision of the endpoints page, kept in the address. An
 * id belongs to one revision, so an address of another one (or an id without one) drops it and says so, as on the tables
 * page.
 */
export function useEndpointsAddress(currentRevision: number) {
  const [params, setParams] = useSearchParams();
  const [dropped, setDropped] = useState(false);
  // What is typed until the address has it: the router takes a new address up later, which a text field cannot wait for.
  const [draft, setDraft] = useState<{ typed: string; over: string }>();
  const revision = params.get("revision");
  const askedEndpoint = parseId(params.get("endpoint"));
  const askedTable = parseId(params.get("table"));
  const view: EndpointsView = params.get("view") === "tables" ? "tables" : "paths";
  const q = params.get("q") ?? "";
  const writeOnly = params.get("write") === "on";
  const current = String(currentRevision);
  const asked = askedEndpoint !== undefined || askedTable !== undefined;
  const outdated = revision === null ? asked : revision !== current;
  if (outdated && asked && !dropped) setDropped(true);
  if (draft && draft.over !== q) setDraft(undefined);
  const shown: Shown = {
    view,
    q,
    writeOnly,
    endpointId: outdated ? undefined : askedEndpoint,
    tableId: outdated ? undefined : askedTable,
  };

  useEffect(() => {
    if (revision === current) return;
    setParams(addressOf(current, { view, q, writeOnly }), { replace: true });
  }, [revision, current, view, q, writeOnly, setParams]);

  const move = (next: Partial<Shown>, replace = false) => {
    setDropped(false);
    setParams(addressOf(current, { ...shown, ...next }), { replace });
  };

  return {
    ...shown,
    typed: draft?.typed ?? q,
    dropped,
    dismissNotice: () => setDropped(false),
    /** The other picture is a step that Back returns from. */
    showView: (next: EndpointsView) => move({ view: next }),
    /** Starting to filter is a step that Back returns from; typing on is not one for each letter. */
    search: (next: string) => {
      setDraft({ typed: next, over: q });
      // By what was typed, not by the address: a key can be pressed before the address has the one before it.
      move({ q: next }, (draft?.typed ?? q) !== "");
    },
    filterWrites: (next: boolean) => move({ writeOnly: next }),
    /** The GET endpoints that can write, all of them. */
    onlyWrites: () => move({ q: "", writeOnly: true }),
    showAll: () => move({ q: "", writeOnly: false }),
    /** The paths with a part in them, from the head of its column. */
    pickPart: (part: string) => move({ view: "paths", q: part }),
    /**
     * Choosing an endpoint is no step in the history, unless it leads to the other picture. With `unfiltered` the filters
     * that would hide it are dropped.
     */
    choose: (endpointId: number, unfiltered = false) =>
      move({ view: "paths", endpointId, ...(unfiltered ? { q: "", writeOnly: false } : {}) }, view === "paths"),
    chooseTable: (tableId: number) => move({ view: "tables", tableId }, view === "tables"),
  };
}
