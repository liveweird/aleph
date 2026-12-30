// The period of history the numbers of a repository's pages count: its three parameters, named in the address as in the
// API, and the days they stand for. The server refuses what it cannot read, so only what it can is ever asked.
import type { ParseKeys, TFunction } from "i18next";

/** `last` (the last N days, weeks or months), or the days of `since` and `until`, both included, either left open. */
export interface Period {
  last?: string;
  since?: string;
  until?: string;
}

/** What the control offers beside the whole history and two dates of one's own. */
export const PERIOD_PRESETS = [
  { last: "30d", label: "period.last30d" },
  { last: "90d", label: "period.last90d" },
  { last: "6m", label: "period.last6m" },
  { last: "12m", label: "period.last12m" },
] as const satisfies readonly { last: string; label: ParseKeys }[];

/** The id of the control that chooses a period, which takes the focus when a button that leaves one goes away. */
export const PERIOD_CONTROL_ID = "period-control";

const PARAMS = ["last", "since", "until"] as const;
const MOST_UNITS = 3650;
const DAY_MILLIS = 86_400_000;

export type PeriodUnit = "d" | "w" | "m";

export function parseLast(last: string): { count: number; unit: PeriodUnit } | undefined {
  const found = /^([1-9]\d{0,3})([dwm])$/.exec(last);
  if (!found || Number(found[1]) > MOST_UNITS) return undefined;
  return { count: Number(found[1]), unit: found[2] as PeriodUnit };
}

const dayOf = (millis: number) => new Date(millis).toISOString().slice(0, 10);

/** A day that exists, written `YYYY-MM-DD`, from 1970 on. */
export function isDay(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || text < "1970") return false;
  const millis = Date.parse(text);
  // A day past the end of its month would be read as one of the next.
  return !Number.isNaN(millis) && dayOf(millis) === text;
}

/** The period a query string asks for, or nothing where it asks for none or for what the server would refuse. */
export function readPeriod(search: string): Period | undefined {
  const params = new URLSearchParams(search);
  const [last, since, until] = PARAMS.map((name) => params.get(name) || undefined);
  if (last !== undefined) return since === undefined && until === undefined && parseLast(last) ? { last } : undefined;
  if ([since, until].some((day) => day !== undefined && !isDay(day))) return undefined;
  if (since !== undefined && until !== undefined && since > until) return undefined;
  if (since === undefined && until === undefined) return undefined;
  return { ...(since && { since }), ...(until && { until }) };
}

/** The query string with the period in place of whatever it said of one; as it was where neither says anything. */
export function periodSearch(search: string, period: Period | undefined): string {
  const params = new URLSearchParams(search);
  if (!period && !PARAMS.some((name) => params.has(name))) return search;
  for (const name of PARAMS) params.delete(name);
  for (const name of PARAMS) {
    const value = period?.[name];
    if (value) params.set(name, value);
  }
  const written = params.toString();
  return written && `?${written}`;
}

/** [text] before the first [mark], and from it on. */
function cutAt(text: string, mark: string): [string, string] {
  const at = text.indexOf(mark);
  return at < 0 ? [text, ""] : [text.slice(0, at), text.slice(at)];
}

/** A link with the period in its query, so that it keeps the period where it is opened in another tab. */
export function withPeriod(to: string, period: Period | undefined): string {
  const [address, fragment] = cutAt(to, "#");
  const [path, search] = cutAt(address, "?");
  return path + periodSearch(search, period) + fragment;
}

/** The day [count] months before one, or the last of that month where it is shorter, as PostgreSQL counts. */
function monthsBefore(day: Date, count: number): number {
  const year = day.getUTCFullYear();
  const month = day.getUTCMonth() - count;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return Date.UTC(year, month, Math.min(day.getUTCDate(), last));
}

/**
 * The days a period counts, both included; an open side is absent. "The last N" counts back from the UTC day of the
 * indexed commit, that day included, as the server does (`period.blood`).
 */
export function periodDays(period: Period, commitTime: number): { since?: string; until?: string } {
  const last = period.last === undefined ? undefined : parseLast(period.last);
  if (!last) return { since: period.since, until: period.until };
  const until = dayOf(commitTime);
  const next = Date.parse(until) + DAY_MILLIS;
  const since =
    last.unit === "m"
      ? monthsBefore(new Date(next), last.count)
      : next - last.count * (last.unit === "w" ? 7 : 1) * DAY_MILLIS;
  return { since: dayOf(since), until };
}

// A day of the history is a UTC day, so it is written as one, whatever the device's time zone.
const dayFormat = (language: string | undefined) =>
  new Intl.DateTimeFormat(language, { dateStyle: "medium", timeZone: "UTC" });

function formatDay(day: string, language: string | undefined): string {
  return dayFormat(language).format(Date.parse(day));
}

/** The days of a period as short as they can be written, for the control. */
export function periodRange(
  t: TFunction,
  { since, until }: { since?: string; until?: string },
  language: string | undefined,
): string {
  if (since && until) return dayFormat(language).formatRange(Date.parse(since), Date.parse(until));
  if (since) return t("period.sinceDay", { from: formatDay(since, language) });
  return t("period.untilDay", { to: formatDay(until!, language) });
}

/** What the numbers count, in a sentence; [counting] says where the days were counted back from. */
export function periodSentence(
  t: TFunction,
  { since, until }: { since?: string; until?: string },
  language: string | undefined,
  counting: boolean = false,
): string {
  const from = since && formatDay(since, language);
  const to = until && formatDay(until, language);
  if (from && to) return t(counting ? "period.showing.last" : "period.showing.dates", { from, to });
  if (from) return t("period.showing.since", { from });
  return t("period.showing.until", { to });
}
