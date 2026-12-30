import { afterEach, describe, expect, test } from "vitest";
import { revisionMeasures, revisionResponse } from "../test/fixtures";
import { awaitsMeasures, isElementSortField, isElementView, measuredBy, shownSort, storeElementView, storeFilesBy, storeNameSearch } from "./elementViews";

const all = { complexity: true, fan: true, changes: true, reach: true };
const unknown = { complexity: undefined, fan: undefined, changes: undefined, reach: undefined };

describe("the order the element list shows", () => {
  test("is the one asked for where its measure is there", () => {
    expect(shownSort("fanIn", "desc", all)).toEqual({ field: "fanIn", dir: "desc" });
    expect(shownSort("cognitive", "asc", all)).toEqual({ field: "cognitive", dir: "asc" });
    expect(shownSort("name", "asc", all)).toEqual({ field: "name", dir: "asc" });
  });

  test("counts places without fan numbers, and elements again once they are there", () => {
    expect(shownSort("fanIn", "desc", { ...all, fan: false })).toEqual({ field: "depIn", dir: "desc" });
    expect(shownSort("fanOut", "asc", { ...all, fan: false })).toEqual({ field: "depOut", dir: "asc" });
    expect(shownSort("depIn", "desc", all)).toEqual({ field: "fanIn", dir: "desc" });
    expect(shownSort("depOut", "desc", all)).toEqual({ field: "fanOut", dir: "desc" });
  });

  test("falls back to the names without scores", () => {
    expect(shownSort("cognitive", "desc", { ...all, complexity: false })).toEqual({
      field: "qualifiedName",
      dir: "asc",
    });
  });

  test("falls back to the names without a history", () => {
    for (const field of ["changes", "recentChanges", "hotspot"] as const) {
      expect(shownSort(field, "desc", all)).toEqual({ field, dir: "desc" });
      expect(shownSort(field, "desc", { ...all, changes: false })).toEqual({ field: "qualifiedName", dir: "asc" });
      expect(awaitsMeasures(field, unknown)).toBe(true);
      expect(awaitsMeasures(field, { ...unknown, changes: false })).toBe(false);
    }
  });

  test("falls back to the names where it was not counted what a change reached", () => {
    expect(shownSort("recentReaching", "desc", all)).toEqual({ field: "recentReaching", dir: "desc" });
    expect(shownSort("recentReaching", "desc", { ...all, reach: false })).toEqual({ field: "qualifiedName", dir: "asc" });
    expect(awaitsMeasures("recentReaching", { ...all, reach: undefined })).toBe(true);
    expect(awaitsMeasures("recentReaching", { ...unknown, reach: true })).toBe(false);
  });

  test("waits only for the measure it depends on", () => {
    expect(awaitsMeasures("cognitive", unknown)).toBe(true);
    expect(awaitsMeasures("fanOut", unknown)).toBe(true);
    expect(awaitsMeasures("depIn", unknown)).toBe(true);
    expect(awaitsMeasures("name", unknown)).toBe(false);
    expect(awaitsMeasures("qualifiedName", unknown)).toBe(false);
    expect(awaitsMeasures("fanIn", all)).toBe(false);
  });
});

describe("what a revision has", () => {
  test("is what it says it has", () => {
    expect(measuredBy(revisionResponse({ measures: revisionMeasures() }), false)).toEqual(all);
    expect(measuredBy(revisionResponse({ measures: { rules: 1, fanCounted: false, changesCounted: false, reachCounted: false } }), false)).toEqual({
      complexity: false,
      fan: false,
      changes: false,
      reach: false,
    });
    expect(measuredBy(revisionResponse(), false)).toEqual({ complexity: false, fan: false, changes: false, reach: false });
  });

  test("is not known before it is read, and is assumed where it cannot be", () => {
    expect(measuredBy(undefined, false)).toEqual(unknown);
    expect(measuredBy(undefined, true)).toEqual(all);
  });
});

describe("a stored view", () => {
  afterEach(() => localStorage.clear());

  const stored = (key: string) => JSON.parse(localStorage.getItem(`aleph.viewSettings.elements.${key}`) ?? "null");

  test("replaces the filters and the order, and keeps the page size", () => {
    localStorage.setItem("aleph.viewSettings.elements.paging", JSON.stringify({ pageSize: 60, sortField: "name" }));
    storeElementView("hardest");
    // Whether libraries are shown is not a view's to say.
    expect(stored("filter.declared")).toBeNull();
    storeNameSearch("Cart");
    expect(stored("filter.declared")).toBeNull();
    expect(localStorage.getItem("aleph.viewSettings.shown.external")).toBeNull();
    storeElementView("hardest");

    expect(stored("filter.categories")).toEqual(["CALLABLE"]);
    expect(stored("filter.origin")).toBe("WRITTEN");
    expect(stored("filter.name")).toBe("");
    expect(stored("paging")).toEqual({ pageSize: 60, sortField: "cognitive", sortDir: "desc" });
  });

  test("can be the files by one measure", () => {
    storeFilesBy("cognitive");
    expect(stored("filter.categories")).toEqual(["FILE"]);
    expect(stored("paging")).toMatchObject({ sortField: "cognitive", sortDir: "desc" });
    expect(isElementSortField("cognitive")).toBe(true);
    expect(isElementSortField("size")).toBe(false);
  });

  test("is one of the known ones", () => {
    expect(isElementView("reaches")).toBe(true);
    expect(isElementView("nonsense")).toBe(false);
    expect(isElementView(null)).toBe(false);
  });
});
