// The views the element list offers: each a question about the code, as filters and an order. A view asks for a measure
// that a revision may not have, so what is asked for and what is shown are told apart here.
import type { ParseKeys } from "i18next";
import type { Revision } from "../api/revisions";
import type { SortDir } from "../components/SortHeader";
import { readStoredJson, writeStoredJson } from "../hooks/useStoredState";
import type { ElementCategory } from "./graphModel";

export const ELEMENT_SETTINGS_KEY = "elements";

export const ELEMENT_SORT_FIELDS = ["name", "qualifiedName", "depIn", "depOut", "cognitive", "fanIn", "fanOut", "changes", "recentChanges", "hotspot"] as const;
export type ElementSortField = (typeof ELEMENT_SORT_FIELDS)[number];

export const ELEMENT_VIEW_NAMES = ["hardest", "dependedOn", "reaches", "hotspots"] as const;
export type ElementViewName = (typeof ELEMENT_VIEW_NAMES)[number];

interface ElementView {
  label: ParseKeys;
  /** Why an item is where it is in the list. */
  why: ParseKeys;
  categories: ElementCategory[];
  field: ElementSortField;
  dir: SortDir;
  /** Every view leaves test code out. */
  test: "false";
  origin: "" | "WRITTEN";
}

export const ELEMENT_VIEWS: Record<ElementViewName, ElementView> = {
  // The callables written by hand outside tests: those the spread of the scores counts, and the constructors and
  // initialisers, which it leaves out.
  hardest: {
    label: "measures.question.hardest",
    why: "measures.view.hardest",
    categories: ["CALLABLE"],
    field: "cognitive",
    dir: "desc",
    test: "false",
    origin: "WRITTEN",
  },
  dependedOn: {
    label: "measures.question.dependedOn",
    why: "measures.view.dependedOn",
    categories: ["TYPE"],
    field: "fanIn",
    dir: "desc",
    test: "false",
    origin: "",
  },
  reaches: {
    label: "measures.question.reaches",
    why: "measures.view.reaches",
    categories: ["TYPE"],
    field: "fanOut",
    dir: "desc",
    test: "false",
    origin: "",
  },
  // The callables that have a place among the others: those written by hand outside tests.
  hotspots: {
    label: "measures.question.hotspots",
    why: "measures.view.hotspots",
    categories: ["CALLABLE"],
    field: "hotspot",
    dir: "desc",
    test: "false",
    origin: "WRITTEN",
  },
};

/** The view the list starts with: what breaks most if it changes. */
export const START_VIEW = ELEMENT_VIEWS.dependedOn;

export const sameCategories = (categories: string[], wanted: readonly ElementCategory[]) =>
  categories.length === wanted.length && wanted.every((category) => categories.includes(category));

export const isElementView = (value: unknown): value is ElementViewName =>
  (ELEMENT_VIEW_NAMES as readonly unknown[]).includes(value);

/** Which measures a revision has; undefined while that is not known yet. */
export interface Measured {
  complexity: boolean | undefined;
  fan: boolean | undefined;
  changes: boolean | undefined;
}

/** What the revision has. Where it cannot be read, the list is asked as usual and says what went wrong itself. */
export function measuredBy(revision: Revision | undefined, failed: boolean): Measured {
  if (revision) {
    return {
      complexity: revision.measures?.complexity !== undefined,
      fan: revision.measures?.fanCounted === true,
      changes: revision.measures?.changesCounted === true,
    };
  }
  const assumed = failed ? true : undefined;
  return { complexity: assumed, fan: assumed, changes: assumed };
}

/** Whether the order is one by what the history says. */
const ordersByChanges = (field: ElementSortField) =>
  field === "changes" || field === "recentChanges" || field === "hotspot";

/**
 * The order that is shown for the one that was asked for. Without fan numbers the list counts places, which is another
 * thing and so has its own columns. Without scores, or without a history, there is nothing like them to order by, so
 * the names are used.
 */
export function shownSort(field: ElementSortField, dir: SortDir, measured: Measured) {
  const missing =
    (field === "cognitive" && measured.complexity === false) || (ordersByChanges(field) && measured.changes === false);
  if (missing) return { field: "qualifiedName" as const, dir: "asc" as const };
  const places = measured.fan === false;
  const shown: Partial<Record<ElementSortField, ElementSortField>> = places
    ? { fanIn: "depIn", fanOut: "depOut" }
    : { depIn: "fanIn", depOut: "fanOut" };
  return { field: shown[field] ?? field, dir };
}

/** Whether what is shown depends on a measure that is not known yet. */
export function awaitsMeasures(field: ElementSortField, measured: Measured): boolean {
  if (field === "cognitive") return measured.complexity === undefined;
  if (ordersByChanges(field)) return measured.changes === undefined;
  return field !== "name" && field !== "qualifiedName" && measured.fan === undefined;
}

/** Puts a view into what this device remembers of the list, before the list reads it. */
export function storeElementView(name: ElementViewName) {
  const view = ELEMENT_VIEWS[name];
  const filters = {
    name: "",
    categories: view.categories,
    kinds: [],
    declared: "own",
    test: view.test,
    origin: view.origin,
  };
  for (const [filter, value] of Object.entries(filters)) {
    writeStoredJson(`${ELEMENT_SETTINGS_KEY}.filter.${filter}`, value);
  }
  const paging = readStoredJson(`${ELEMENT_SETTINGS_KEY}.paging`) as object | undefined;
  writeStoredJson(`${ELEMENT_SETTINGS_KEY}.paging`, { ...paging, sortField: view.field, sortDir: view.dir });
}
