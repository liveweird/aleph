import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

interface Shown {
  q: string;
  writeOnly: boolean;
  endpointId?: number;
}

const parseId = (value: string | null) =>
  value !== null && /^(0|[1-9]\d{0,9})$/.test(value) ? Number(value) : undefined;

function addressOf(revision: string, { q, writeOnly, endpointId }: Shown) {
  return {
    revision,
    ...(endpointId === undefined ? {} : { endpoint: String(endpointId) }),
    ...(q === "" ? {} : { q }),
    ...(writeOnly ? { write: "on" } : {}),
  };
}

/**
 * The filters, the chosen endpoint and the revision of the endpoints page, kept in the address. An id belongs to one
 * revision, so an address of another one (or an id without one) drops it and says so, as on the tables page.
 */
export function useEndpointsAddress(currentRevision: number) {
  const [params, setParams] = useSearchParams();
  const [dropped, setDropped] = useState(false);
  // What is typed until the address has it: the router takes a new address up later, which a text field cannot wait for.
  const [draft, setDraft] = useState<{ typed: string; over: string }>();
  const revision = params.get("revision");
  const asked = parseId(params.get("endpoint"));
  const q = params.get("q") ?? "";
  const writeOnly = params.get("write") === "on";
  const current = String(currentRevision);
  const outdated = revision === null ? asked !== undefined : revision !== current;
  if (outdated && asked !== undefined && !dropped) setDropped(true);
  if (draft && draft.over !== q) setDraft(undefined);
  const shown: Shown = { q, writeOnly, endpointId: outdated ? undefined : asked };

  useEffect(() => {
    if (revision === current) return;
    setParams(addressOf(current, { q, writeOnly }), { replace: true });
  }, [revision, current, q, writeOnly, setParams]);

  const move = (next: Partial<Shown>, replace = false) => {
    setDropped(false);
    setParams(addressOf(current, { ...shown, ...next }), { replace });
  };

  return {
    ...shown,
    typed: draft?.typed ?? q,
    dropped,
    dismissNotice: () => setDropped(false),
    /** Starting to filter is a step that Back returns from; typing on is not one for each letter. */
    search: (next: string) => {
      setDraft({ typed: next, over: q });
      move({ q: next }, q !== "");
    },
    filterWrites: (next: boolean) => move({ writeOnly: next }),
    /** The GET endpoints that can write, all of them. */
    onlyWrites: () => move({ q: "", writeOnly: true }),
    showAll: () => move({ q: "", writeOnly: false }),
    /** Choosing an endpoint is no step in the history. With `unfiltered` the filters that would hide it are dropped. */
    choose: (endpointId: number, unfiltered = false) =>
      move({ endpointId, ...(unfiltered ? { q: "", writeOnly: false } : {}) }, true),
  };
}
