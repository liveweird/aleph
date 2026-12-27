import { CERTAINTIES, DEPENDENCY_CATEGORIES, type Certainty, type DependencyCategory } from "../utils/graphModel";
import { isBoolean, isStringArray, useStoredState } from "./useStoredState";

/** The graph request's filter parameters. A list is absent when nothing of it is switched off. */
interface GraphFilterValues {
  category?: DependencyCategory[];
  kind?: string[];
  certainty?: Certainty[];
  external: boolean;
  test: boolean;
}

/** One list of switches: what is stored is what is OFF, so that a new value starts on. */
function useSwitches<T extends string>(key: string, all: readonly T[]) {
  const [stored, setStored] = useStoredState<string[]>(key, [], isStringArray);
  const hidden = new Set(all.filter((value) => stored.includes(value)));
  const shown = all.filter((value) => !hidden.has(value));
  return {
    stored,
    hidden,
    setHidden: (next: ReadonlySet<T>) => setStored(all.filter((value) => next.has(value))),
    /** The values to ask for; `undefined` for all of them. */
    narrowed: hidden.size === 0 ? undefined : shown,
    none: all.length > 0 && shown.length === 0,
  };
}

/**
 * The graph page's filters, stored on the device under `aleph.viewSettings.<viewKey>.filter.*`. [kinds] are the exact
 * dependency kinds the server knows; while they load, `ready` holds the request back if a stored choice needs them.
 * `nothing` means that one whole list is switched off, so there is nothing to ask for.
 */
export function useGraphFilterState(viewKey: string, kinds: readonly string[], kindsLoading = false) {
  const categories = useSwitches(`${viewKey}.filter.hiddenCategories`, DEPENDENCY_CATEGORIES);
  const exactKinds = useSwitches(`${viewKey}.filter.hiddenKinds`, kinds);
  const certainties = useSwitches(`${viewKey}.filter.hiddenCertainties`, CERTAINTIES);
  const [external, setExternal] = useStoredState(`${viewKey}.filter.external`, true, isBoolean);
  const [test, setTest] = useStoredState(`${viewKey}.filter.test`, true, isBoolean);

  const values: GraphFilterValues = {
    category: categories.narrowed,
    kind: exactKinds.narrowed,
    certainty: certainties.narrowed,
    external,
    test,
  };

  return {
    values,
    categories: { hidden: categories.hidden, setHidden: categories.setHidden },
    kinds: { hidden: exactKinds.hidden, setHidden: exactKinds.setHidden },
    certainties: { hidden: certainties.hidden, setHidden: certainties.setHidden },
    external,
    setExternal,
    test,
    setTest,
    /** For the filter panel's badge: the lists narrowed and the toggles switched off. */
    activeFilterCount: [values.category, values.kind, values.certainty, external ? undefined : 1, test ? undefined : 1]
      .filter((active) => active !== undefined).length,
    nothing: categories.none || exactKinds.none || certainties.none,
    ready: exactKinds.stored.length === 0 || !kindsLoading,
  };
}
