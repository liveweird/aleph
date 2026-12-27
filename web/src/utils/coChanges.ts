// What the pages say of files that keep changing together, and the views of their list.
import type { ParseKeys } from "i18next";
import type { CoChange, FileDependency, SetAside } from "../api/coChanges";

export const DEPENDENCY_LABELS: Record<FileDependency, ParseKeys> = {
  SURE: "coChanges.dependency.SURE",
  POSSIBLE: "coChanges.dependency.POSSIBLE",
  NONE: "coChanges.dependency.NONE",
  UNKNOWN: "coChanges.dependency.UNKNOWN",
};

export const SET_ASIDE_LABELS: Record<SetAside, ParseKeys> = {
  NONE: "coChanges.setAside.NONE",
  TEST: "coChanges.setAside.TEST",
  DOCUMENT: "coChanges.setAside.DOCUMENT",
  TRANSLATION: "coChanges.setAside.TRANSLATION",
  GENERATED: "coChanges.setAside.GENERATED",
};

export const DEPENDENCIES = Object.keys(DEPENDENCY_LABELS) as FileDependency[];
export const SET_ASIDES = Object.keys(SET_ASIDE_LABELS) as SetAside[];

/** A view is the two filters it sets; an empty one lets everything through. */
interface CoChangeView {
  label: ParseKeys;
  why: ParseKeys;
  dependency: FileDependency[];
  setAside: SetAside[];
}

export const CO_CHANGE_VIEW_NAMES = ["hidden", "unread", "all"] as const;
export type CoChangeViewName = (typeof CO_CHANGE_VIEW_NAMES)[number];

export const CO_CHANGE_VIEWS: Record<CoChangeViewName, CoChangeView> = {
  hidden: { label: "coChanges.view.hidden", why: "coChanges.view.hiddenWhy", dependency: ["NONE"], setAside: ["NONE"] },
  unread: { label: "coChanges.view.unread", why: "coChanges.view.unreadWhy", dependency: ["UNKNOWN"], setAside: ["NONE"] },
  all: { label: "coChanges.view.all", why: "coChanges.view.allWhy", dependency: [], setAside: [] },
};

/** The view the list starts with. */
export const START_VIEW = CO_CHANGE_VIEWS.hidden;

/** Whether two choices of a filter are the same, in whatever order they were made. */
export const sameChoice = (one: readonly string[], other: readonly string[]): boolean =>
  one.length === other.length && one.every((value) => other.includes(value));

/**
 * How many times more often the two changed together than changes that have nothing to do with each other would:
 * `commits` are all the commits that were counted.
 */
export const lift = ({ shared, first, second }: CoChange, commits: number): number =>
  (shared * commits) / (first.changes * second.changes);
