import { describe, expect, test } from "vitest";
import i18n from "../i18n";
import { isDay, periodDays, periodRange, periodSearch, periodSentence, readPeriod, withPeriod } from "./period";

// The indexed commit of the server's cases: a moment late in a UTC day, so that the time zone cannot move it.
const at = (day: string) => Date.parse(`${day}T23:30:00Z`);
/** A date range is joined by a dash with thin spaces around it, which no test should have to write. */
const plain = (words: string) => words.replace(/\s/g, " ");

describe("the period in an address", () => {
  test.each([
    ["?last=30d", { last: "30d" }],
    ["?last=3650w&view=x", { last: "3650w" }],
    ["?last=6m", { last: "6m" }],
    ["?since=2024-01-02&until=2024-01-31", { since: "2024-01-02", until: "2024-01-31" }],
    ["?since=2024-01-02", { since: "2024-01-02" }],
    ["?until=2024-02-29", { until: "2024-02-29" }],
    ["?last=30d&since=", { last: "30d" }],
  ])("reads %s", (search, period) => {
    expect(readPeriod(search)).toEqual(period);
  });

  test.each([
    "",
    "?view=groups",
    "?last=",
    "?last=0d",
    "?last=3651d",
    "?last=30y",
    "?last=30d&since=2024-01-01",
    "?since=2026-02-30",
    "?since=1969-12-31",
    "?since=2024-1-2",
    "?since=2024-02-01&until=2024-01-31",
  ])("reads no period from “%s”, which the server would refuse", (search) => {
    expect(readPeriod(search)).toBeUndefined();
  });

  test("knows the days that exist", () => {
    expect([isDay("2024-02-29"), isDay("2023-02-29"), isDay("2024-13-01"), isDay("9999-12-31")]).toEqual([
      true,
      false,
      false,
      true,
    ]);
  });

  test("is written in place of another, beside what else the address says", () => {
    expect(periodSearch("?view=groups&last=30d", { since: "2024-01-02" })).toBe("?view=groups&since=2024-01-02");
    expect(periodSearch("?last=30d", undefined)).toBe("");
    expect(periodSearch("?revision=5&last=no", undefined)).toBe("?revision=5");
    // Untouched, so that nothing is written anew where there is nothing to say.
    expect(periodSearch("?q=a%20b", undefined)).toBe("?q=a%20b");
    expect(withPeriod("/repositories/3/element?revision=5&id=7", { last: "90d" })).toBe(
      "/repositories/3/element?revision=5&id=7&last=90d",
    );
    expect(withPeriod("/repositories/3", { last: "90d" })).toBe("/repositories/3?last=90d");
    expect(withPeriod("/repositories/3", undefined)).toBe("/repositories/3");
  });
});

describe("the days of a period", () => {
  test.each([
    ["30d", "2024-01-01", "2023-12-03"],
    ["1d", "2024-01-01", "2024-01-01"],
    ["2w", "2024-01-01", "2023-12-19"],
    ["12m", "2024-01-01", "2023-01-02"],
    // The month before is shorter, so it starts on its last day, as PostgreSQL counts.
    ["1m", "2024-03-30", "2024-02-29"],
    ["6m", "2024-08-30", "2024-02-29"],
  ])("counts %s back from the day of the indexed commit, that day included", (last, day, since) => {
    expect(periodDays({ last }, at(day))).toEqual({ since, until: day });
  });

  test("are the ones that were asked for, an open side left open", () => {
    expect(periodDays({ since: "2024-01-02" }, at("2024-01-01"))).toEqual({ since: "2024-01-02", until: undefined });
  });

  test("are written short for the control, and in a sentence", () => {
    const days = { since: "2024-01-02", until: "2024-01-31" };
    expect(plain(periodRange(i18n.t, days, "en"))).toBe("Jan 2 – 31, 2024");
    expect(periodRange(i18n.t, { since: "2024-01-02" }, "en")).toBe("Since Jan 2, 2024");
    expect(periodRange(i18n.t, { until: "2024-01-31" }, "en")).toBe("Until Jan 31, 2024");
    expect(periodSentence(i18n.t, days, "en")).toBe("History numbers count Jan 2, 2024 to Jan 31, 2024.");
    expect(periodSentence(i18n.t, days, "en", true)).toBe(
      "History numbers count Jan 2, 2024 to Jan 31, 2024: counted back from the indexed commit, not from today.",
    );
    expect(periodSentence(i18n.t, { since: "2024-01-02" }, "en")).toBe("History numbers count from Jan 2, 2024 on.");
    expect(periodSentence(i18n.t, { until: "2024-01-31" }, "en")).toBe("History numbers count up to Jan 31, 2024.");
  });
});

describe("a link with the period", () => {
  test.each([
    ["/repositories/3/graph#query=a", "/repositories/3/graph?last=30d#query=a"],
    ["/repositories/3/elements?view=x#q", "/repositories/3/elements?view=x&last=30d#q"],
  ])("keeps the fragment of %s behind the query", (to, expected) => {
    expect(withPeriod(to, { last: "30d" })).toBe(expected);
    expect(withPeriod(to, undefined)).toBe(to);
  });
});
