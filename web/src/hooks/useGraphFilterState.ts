import { CERTAINTIES, DEPENDENCY_CATEGORIES, type Certainty, type DependencyCategory } from "../utils/graphModel";
import { useShownExternal } from "./useShownExternal";
import { isBoolean, isStringArray, useStoredState } from "./useStoredState";

/** The graph request's filter parameters. A parameter is absent when nothing of it is switched off. */
interface GraphFilterValues {
  category?: DependencyCategory[];
  kind?: string[];
  certainty?: Certainty[];
  /** `false` for only what is declared inside the repository; absent for both. */
  external?: false;
  /** `false` for only what is not test code; absent for both. */
  test?: false;
}

const NONE: readonly never[] = [];

/** One list of switches: what is stored is what is OFF, so that a new value starts on. [off] are those that start off. */
function useSwitches<T extends string>(key: string, all: readonly T[], off: readonly T[] = NONE) {
  const [stored, setStored] = useStoredState<string[]>(key, [...off], isStringArray);
  const hidden = new Set(all.filter((value) => stored.includes(value)));
  const shown = all.filter((value) => !hidden.has(value));
  const setHidden = (next: ReadonlySet<T>) => setStored(all.filter((value) => next.has(value)));
  return {
    stored,
    hidden,
    setHidden,
    /** Back to how the list starts. */
    reset: () => setHidden(new Set(off)),
    /** Whether the list differs from how it starts. */
    changed: hidden.size !== off.length || off.some((value) => !hidden.has(value)),
    /** The values to ask for; `undefined` for all of them. */
    narrowed: hidden.size === 0 ? undefined : shown,
    none: all.length > 0 && shown.length === 0,
  };
}

/**
 * The first view is there to understand the code base itself, so libraries (what is declared outside it) and test code
 * start switched off.
 */
const DEFAULT_EXTERNAL = false;
const DEFAULT_TEST = false;

/** Where a picture keeps its switches, and how it starts, where that is not the graph's own way. */
interface GraphFilterStart {
  test: string;
  certainties: string;
  /** The certainties that start switched off. */
  uncertain: readonly Certainty[];
}

/**
 * The graph page's filters, stored on the device under `aleph.viewSettings.<viewKey>.filter.*`; whether libraries are
 * shown is not one of them but the choice of every page ([useShownExternal]). [kinds] are the exact dependency kinds
 * the server knows; while they load, `ready` holds the request back if a stored choice needs them. `emptied` names the
 * lists switched off as a whole: with one of them there is nothing to ask for. [start] is for a picture that shares the
 * switch of test code with a list, and starts with other certainties.
 */
export function useGraphFilterState(
  viewKey: string,
  kinds: readonly string[],
  kindsLoading = false,
  start: GraphFilterStart = {
    test: `${viewKey}.filter.test`,
    certainties: `${viewKey}.filter.hiddenCertainties`,
    uncertain: NONE,
  },
) {
  const categories = useSwitches(`${viewKey}.filter.hiddenCategories`, DEPENDENCY_CATEGORIES);
  const exactKinds = useSwitches(`${viewKey}.filter.hiddenKinds`, kinds);
  const certainties = useSwitches(start.certainties, CERTAINTIES, start.uncertain);
  const [external, setExternal] = useShownExternal();
  const [test, setTest] = useStoredState(start.test, DEFAULT_TEST, isBoolean);

  const values: GraphFilterValues = {
    category: categories.narrowed,
    kind: exactKinds.narrowed,
    certainty: certainties.narrowed,
    external: external ? undefined : false,
    test: test ? undefined : false,
  };
  const emptied = [
    ...(categories.none ? (["categories"] as const) : []),
    ...(exactKinds.none ? (["kinds"] as const) : []),
    ...(certainties.none ? (["certainties"] as const) : []),
  ];

  const everyDependency = () => {
    categories.setHidden(new Set());
    exactKinds.setHidden(new Set());
    certainties.setHidden(new Set());
  };
  const reset = () => {
    categories.reset();
    exactKinds.reset();
    certainties.reset();
    setExternal(DEFAULT_EXTERNAL);
    setTest(DEFAULT_TEST);
  };
  /** Switches on what is named, and nothing else: a button brings back only what its words say. */
  const showLeftOut = (named: { external: boolean; test: boolean }) => {
    if (named.external) setExternal(true);
    if (named.test) setTest(true);
  };
  const lists = [categories, exactKinds, certainties].filter((list) => list.changed).length;

  return {
    values,
    categories: { hidden: categories.hidden, setHidden: categories.setHidden },
    kinds: { hidden: exactKinds.hidden, setHidden: exactKinds.setHidden },
    certainties: { hidden: certainties.hidden, setHidden: certainties.setHidden },
    external,
    setExternal,
    test,
    setTest,
    /** Back to how the page starts. */
    reset,
    showLeftOut,
    /** Every filter off, the defaults included: for a picture that they leave empty. */
    showEverything: () => {
      everyDependency();
      showLeftOut({ external: true, test: true });
    },
    /** For the filter panel's badge: the differences from how the page starts. */
    activeFilterCount: lists + Number(external !== DEFAULT_EXTERNAL) + Number(test !== DEFAULT_TEST),
    emptied,
    ready: exactKinds.stored.length === 0 || !kindsLoading,
  };
}
