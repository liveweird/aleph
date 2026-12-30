/* eslint-disable react-refresh/only-export-components -- the provider and the hooks that read it are one thing */
import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { subscribeAuthLifecycle } from "../auth";
import { periodSearch, readPeriod, withPeriod, type Period } from "../utils/period";

interface Store {
  /** The period chosen for each repository, by its id. */
  periods: Readonly<Record<number, Period | undefined>>;
  remember: (repositoryId: number, period: Period | undefined) => void;
}

const PeriodContext = createContext<Store>({ periods: {}, remember: () => {} });

const same = (a: Period | undefined, b: Period | undefined) =>
  a?.last === b?.last && a?.since === b?.since && a?.until === b?.until;

/**
 * Keeps the period of each repository for as long as the tab and the sign-in last, since a move within the app may
 * write an address without it. The device does not remember it.
 */
export function PeriodProvider({ children }: { children: ReactNode }) {
  const [periods, setPeriods] = useState<Store["periods"]>({});
  const remember = useCallback((repositoryId: number, period: Period | undefined) => {
    setPeriods((now) => (same(now[repositoryId], period) ? now : { ...now, [repositoryId]: period }));
  }, []);
  useEffect(() => subscribeAuthLifecycle(() => setPeriods({})), []);
  const store = useMemo(() => ({ periods, remember }), [periods, remember]);
  return <PeriodContext.Provider value={store}>{children}</PeriodContext.Provider>;
}

/** The period of the repository in the address, and how to ask with it. What the address says goes first. */
export function usePeriod() {
  const { periods, remember } = useContext(PeriodContext);
  const repositoryId = Number(useParams().id);
  const { pathname, search, hash, state } = useLocation();
  const navigate = useNavigate();
  const chosen = readPeriod(search) ?? periods[repositoryId];
  const written = periodSearch("", chosen);
  // The same object while the period is the same.
  const period = useMemo(() => readPeriod(written), [written]);
  const key = useMemo(() => (written ? [written.slice(1)] : []), [written]);
  const keep = useCallback((to: string) => withPeriod(to, period), [period]);

  return {
    period,
    /** To spread into a request that takes a period. */
    query: period ?? {},
    /** To spread into the query key of such a request: nothing for the whole history. */
    key,
    /** An address within the repository, with the period. */
    keep,
    /** Chooses a period, or the whole history, without a step in the history of the browser. */
    setPeriod: (next: Period | undefined) => {
      // Both at once: an address that still names the old period would choose it again.
      startTransition(() => {
        remember(repositoryId, next);
        void navigate({ pathname, search: periodSearch(search, next), hash }, { replace: true, state });
      });
    },
  };
}

/**
 * Holds the address and the chosen period together, once for a page: an address that names a period chooses it, and one
 * without gets the chosen one back. Where a period is not [offered], because the history is not all there, the server
 * ignores it: the address loses it and it is forgotten.
 *
 * Its effect has to run before every effect of the page's views that rewrites the address: of two moves made in one
 * pass the later one holds, and a view's rewrite, which is made once, must be that one. One that leaves the period out
 * gets it back right after. Effects run children first and then in the order of the siblings, so call it through
 * [PeriodAddress], ahead of the views, and not in a component that holds them.
 */
export function usePeriodAddress(offered?: boolean) {
  const { periods, remember } = useContext(PeriodContext);
  const repositoryId = Number(useParams().id);
  const { pathname, search, hash, state } = useLocation();
  const navigate = useNavigate();
  const stored = periods[repositoryId];

  useEffect(() => {
    if (!Number.isInteger(repositoryId)) return;
    const none = offered === false;
    const asked = none ? undefined : readPeriod(search);
    if (asked) {
      remember(repositoryId, asked);
      return;
    }
    if (none) remember(repositoryId, undefined);
    // Also takes out of the address what is no period.
    const healed = periodSearch(search, none ? undefined : stored);
    if (healed !== search) void navigate({ pathname, search: healed, hash }, { replace: true, state });
  }, [repositoryId, pathname, search, hash, state, stored, offered, remember, navigate]);
}

/** [usePeriodAddress] as an element, which goes before what it has to precede. */
export function PeriodAddress({ offered }: { offered: boolean | undefined }) {
  usePeriodAddress(offered);
  return null;
}
